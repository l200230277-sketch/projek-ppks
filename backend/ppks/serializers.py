from rest_framework import serializers
from .models import PPKS, KategoriPPKS, PPKSKategori, UploadHistory, Pegawai


class PegawaiSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Pegawai
        fields = ('id', 'nip', 'nama', 'email')


class KategoriPPKSSerializer(serializers.ModelSerializer):
    class Meta:
        model  = KategoriPPKS
        fields = ('id', 'kode_pm', 'nama_kategori')


class PPKSSerializer(serializers.ModelSerializer):
    kategori = serializers.SerializerMethodField()

    def get_kategori(self, obj: PPKS):
        return list(
            obj.categories.values_list('nama_kategori', flat=True).order_by('nama_kategori')
        )

    class Meta:
        model  = PPKS
        fields = (
            'id', 'nik', 'nama', 'jenis_kelamin', 'alamat',
            'desa', 'kecamatan', 'latitude', 'longitude', 'created_at',
            'kategori',
        )


class PPKSKategoriRowSerializer(serializers.ModelSerializer):
    nama      = serializers.CharField(source='ppks.nama',          read_only=True)
    nik       = serializers.CharField(source='ppks.nik',           read_only=True)
    jk        = serializers.CharField(source='ppks.jenis_kelamin', read_only=True)
    kode_pmks = serializers.CharField(source='kategori.kode_pm',   read_only=True)
    jenis_pmks = serializers.CharField(source='kategori.nama_kategori', read_only=True)
    kecamatan = serializers.CharField(source='ppks.kecamatan',     read_only=True)
    desa      = serializers.CharField(source='ppks.desa',          read_only=True)
    alamat    = serializers.CharField(source='ppks.alamat',        read_only=True)

    class Meta:
        model  = PPKSKategori
        fields = ('id', 'nama', 'nik', 'jk', 'kode_pmks', 'jenis_pmks', 'kecamatan', 'desa', 'alamat')


class PPKSByDesaSerializer(serializers.ModelSerializer):
    nama          = serializers.CharField(source='ppks.nama',          read_only=True)
    nik           = serializers.CharField(source='ppks.nik',           read_only=True)
    jenis_kelamin = serializers.CharField(source='ppks.jenis_kelamin', read_only=True)
    alamat        = serializers.CharField(source='ppks.alamat',        read_only=True)
    kecamatan     = serializers.CharField(source='ppks.kecamatan',     read_only=True)
    desa          = serializers.CharField(source='ppks.desa',          read_only=True)
    kode_pm       = serializers.CharField(source='kategori.kode_pm',   read_only=True)
    kategori      = serializers.CharField(source='kategori.nama_kategori', read_only=True)

    class Meta:
        model  = PPKSKategori
        fields = ('nama', 'nik', 'jenis_kelamin', 'alamat', 'kecamatan', 'desa', 'kode_pm', 'kategori')


class StatistikDesaSerializer(serializers.Serializer):
    desa       = serializers.CharField()
    kecamatan  = serializers.CharField()
    total_ppks = serializers.IntegerField()
    kategori   = serializers.DictField(child=serializers.IntegerField())


class UploadHistorySerializer(serializers.ModelSerializer):
    uploaded_by_nama = serializers.CharField(source='uploaded_by.nama', read_only=True, default=None)
    uploaded_by_nip  = serializers.CharField(source='uploaded_by.nip',  read_only=True, default=None)

    class Meta:
        model  = UploadHistory
        fields = ('id', 'file_name', 'uploaded_at', 'total_rows', 'status',
                  'uploaded_by_nama', 'uploaded_by_nip')