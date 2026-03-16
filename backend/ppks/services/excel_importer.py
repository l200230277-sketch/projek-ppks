"""
Excel import for PPKS dataset (~60k+ rows).
Uses bulk_create / bulk_update and transactions for efficiency.
One NIK = one person; categories stored in PPKSKategori.
"""
import pandas as pd
from django.db import transaction
from ppks.models import PPKS, KategoriPPKS, PPKSKategori


# Excel column name variants (normalize to our field names)
COL_NIK = ['nik', 'NIK']
COL_NAMA = ['nama', 'Nama', 'nama_lengkap']
COL_JK = ['jns_kel', 'jenis_kelamin', 'jk', 'Jenis Kelamin']
COL_ALAMAT = ['alamat', 'Alamat']
COL_DESA = ['nm_desa', 'desa', 'Desa', 'nama_desa']
COL_KEC = ['nm_kec', 'kecamatan', 'Kecamatan', 'nama_kec']
COL_KODE_PM = ['kode_pm', 'kode_pmks', 'Kode PMKS']
COL_JENIS_PM = ['jenis_pm', 'jenis_pmks', 'Jenis PMKS', 'jenis_pmks']


def _normalize_str(val):
    if pd.isna(val):
        return ''
    return str(val).strip()


def _find_column(row_columns, candidates):
    for c in candidates:
        if c in row_columns:
            return c
    return None


def _get(row, col):
    if col is None:
        return ''
    val = row.get(col)
    return _normalize_str(val)


def import_excel(file_or_path, batch_size=5000):
    """
    Read Excel and import PPKS + categories.
    Returns dict: { 'created': int, 'updated': int, 'relations': int, 'errors': list }.
    """
    if hasattr(file_or_path, 'read'):
        df = pd.read_excel(file_or_path, engine='openpyxl')
    else:
        df = pd.read_excel(file_or_path, engine='openpyxl')

    # Normalize column names: strip and try common variants
    df.columns = [str(c).strip() for c in df.columns]
    row_columns = list(df.columns)

    col_nik = _find_column(row_columns, COL_NIK)
    col_nama = _find_column(row_columns, COL_NAMA)
    col_jk = _find_column(row_columns, COL_JK)
    col_alamat = _find_column(row_columns, COL_ALAMAT)
    col_desa = _find_column(row_columns, COL_DESA)
    col_kec = _find_column(row_columns, COL_KEC)
    col_kode_pm = _find_column(row_columns, COL_KODE_PM)
    col_jenis_pm = _find_column(row_columns, COL_JENIS_PM)

    if not col_nik:
        return {'created': 0, 'updated': 0, 'relations': 0, 'errors': ['Column NIK not found in Excel.']}

    created = 0
    updated = 0
    relations_added = 0
    errors = []

    # Collect unique (nik) -> PPKS data row
    # and (nik, kode_pm) -> (kode_pm, nama_kategori) for categories
    ppks_by_nik = {}
    categories_by_nik = {}  # nik -> set of (kode_pm, nama_kategori)

    for idx, row in df.iterrows():
        nik_raw = _get(row, col_nik)
        if not nik_raw:
            continue
        nik = _normalize_str(nik_raw)
        if len(nik) > 32:
            nik = nik[:32]

        nama = _get(row, col_nama) or ''
        jk = _get(row, col_jk) or ''
        alamat = _get(row, col_alamat) or ''
        desa = _get(row, col_desa) or ''
        kec = _get(row, col_kec) or ''
        kode_pm = _get(row, col_kode_pm) or ''
        jenis_pm = _get(row, col_jenis_pm) or ''

        if nik not in ppks_by_nik:
            ppks_by_nik[nik] = {
                'nik': nik,
                'nama': nama,
                'jenis_kelamin': jk,
                'alamat': alamat,
                'desa': desa,
                'kecamatan': kec,
            }
        else:
            # Keep first non-empty values if we see same NIK again
            cur = ppks_by_nik[nik]
            if nama and not cur.get('nama'):
                cur['nama'] = nama
            if jk and not cur.get('jenis_kelamin'):
                cur['jenis_kelamin'] = jk
            if alamat and not cur.get('alamat'):
                cur['alamat'] = alamat
            if desa and not cur.get('desa'):
                cur['desa'] = desa
            if kec and not cur.get('kecamatan'):
                cur['kecamatan'] = kec

        if kode_pm or jenis_pm:
            if nik not in categories_by_nik:
                categories_by_nik[nik] = set()
            categories_by_nik[nik].add((kode_pm or 'UNKNOWN', jenis_pm or 'Lainnya'))

    with transaction.atomic():
        existing_niks = set(
            PPKS.objects.filter(nik__in=list(ppks_by_nik.keys())).values_list('nik', flat=True)
        )
        to_create = []
        to_update = []

        for nik, data in ppks_by_nik.items():
            if nik in existing_niks:
                continue
            to_create.append(
                PPKS(
                    nik=data['nik'],
                    nama=data['nama'][:255],
                    jenis_kelamin=data['jenis_kelamin'][:50],
                    alamat=data['alamat'],
                    desa=data['desa'][:255],
                    kecamatan=data['kecamatan'][:255],
                )
            )

        if to_create:
            PPKS.objects.bulk_create(to_create, batch_size=batch_size)
            created = len(to_create)

        # PPKS id by nik (includes newly created)
        ppks_id_by_nik = dict(
            PPKS.objects.filter(nik__in=ppks_by_nik.keys()).values_list('nik', 'id')
        )

        # Get or create KategoriPPKS
        all_categories = set()
        for nik, cats in categories_by_nik.items():
            for kode, nama in cats:
                all_categories.add((kode, nama))

        kategori_map = {}  # (kode_pm, nama_kategori) -> KategoriPPKS
        for kode_pm, nama_kategori in all_categories:
            kat, _ = KategoriPPKS.objects.get_or_create(
                kode_pm=kode_pm or 'UNKNOWN',
                defaults={'nama_kategori': nama_kategori or 'Lainnya'}
            )
            KategoriPPKS.objects.filter(pk=kat.pk).update(
                nama_kategori=nama_kategori or kat.nama_kategori
            )
            kat.nama_kategori = nama_kategori or kat.nama_kategori
            kategori_map[(kode_pm or 'UNKNOWN', nama_kategori or 'Lainnya')] = kat

        # Create PPKSKategori relations (avoid duplicates)
        existing_pairs = set(
            PPKSKategori.objects.filter(
                ppks_id__in=ppks_id_by_nik.values()
            ).values_list('ppks_id', 'kategori_id')
        )
        to_rel = []
        for nik, cats in categories_by_nik.items():
            ppks_id = ppks_id_by_nik.get(nik)
            if not ppks_id:
                continue
            for kode_pm, nama_kategori in cats:
                kat = kategori_map.get((kode_pm or 'UNKNOWN', nama_kategori or 'Lainnya'))
                if not kat:
                    continue
                if (ppks_id, kat.id) in existing_pairs:
                    continue
                to_rel.append(
                    PPKSKategori(ppks_id=ppks_id, kategori_id=kat.id)
                )
                existing_pairs.add((ppks_id, kat.id))

        if to_rel:
            PPKSKategori.objects.bulk_create(to_rel, batch_size=batch_size)
            relations_added = len(to_rel)

    return {
        'created': created,
        'updated': updated,
        'relations': relations_added,
        'errors': errors,
    }
