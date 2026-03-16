"""
Public and admin API views.
Public: wilayah, statistik-desa, kategori (no auth).
Admin: login (JWT), PPKS CRUD, upload-excel, download-rekap (JWT).
"""
import io
from django.db.models import Count, Q
from django.http import HttpResponse
from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import PPKS, KategoriPPKS, PPKSKategori
from .serializers import (
    KategoriPPKSSerializer,
    PPKSSerializer,
    PPKSKategoriRowSerializer,
)
from .services.excel_importer import import_excel


# ----- Auth: JWT login (returns access + refresh) -----
class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = self.user.username
        return data


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = CustomTokenObtainPairSerializer


# ----- Public API (no auth) -----
class WilayahListView(APIView):
    """GET /api/wilayah - list distinct kecamatan and desa from data."""
    permission_classes = [AllowAny]

    def get(self, request):
        kecamatan = list(
            PPKS.objects.values_list('kecamatan', flat=True)
            .distinct()
            .order_by('kecamatan')
        )
        kecamatan = [k for k in kecamatan if k]
        desa = list(
            PPKS.objects.values_list('desa', flat=True)
            .distinct()
            .order_by('desa')
        )
        desa = [d for d in desa if d]
        return Response({
            'kecamatan': kecamatan,
            'desa': desa,
        })


class KategoriListView(APIView):
    """GET /api/kategori - list all PPKS categories."""
    permission_classes = [AllowAny]

    def get(self, request):
        qs = KategoriPPKS.objects.all().order_by('kode_pm')
        ser = KategoriPPKSSerializer(qs, many=True)
        return Response(ser.data)


class StatistikDesaView(APIView):
    """
    GET /api/statistik-desa - per-desa stats for map.
    Returns: [{ desa, kecamatan, total_ppks, kategori: { "Fakir Miskin": n, ... } }]
    """
    permission_classes = [AllowAny]

    def get(self, request):
        # Total people per desa (desa + kecamatan from PPKS)
        totals = (
            PPKS.objects.values('desa', 'kecamatan')
            .annotate(total_ppks=Count('id'))
            .order_by('kecamatan', 'desa')
        )
        # Category counts per (desa, kecamatan) via PPKSKategori -> PPKS
        cat_counts = (
            PPKSKategori.objects
            .values('ppks__desa', 'ppks__kecamatan', 'kategori__nama_kategori')
            .annotate(cnt=Count('id'))
            .order_by('ppks__kecamatan', 'ppks__desa')
        )
        # Build desa -> { total_ppks, kategori: { name: count } }
        by_key = {}
        for t in totals:
            key = (t['desa'] or '', t['kecamatan'] or '')
            by_key[key] = {
                'desa': key[0],
                'kecamatan': key[1],
                'total_ppks': t['total_ppks'],
                'kategori': {},
            }
        for c in cat_counts:
            key = (c['ppks__desa'] or '', c['ppks__kecamatan'] or '')
            if key not in by_key:
                by_key[key] = {
                    'desa': key[0],
                    'kecamatan': key[1],
                    'total_ppks': 0,
                    'kategori': {},
                }
            name = c['kategori__nama_kategori'] or 'Lainnya'
            by_key[key]['kategori'][name] = c['cnt']

        result = list(by_key.values())
        return Response(result)


# ----- Admin API (JWT required) -----
class PPKSListCreateView(generics.ListCreateAPIView):
    """
    GET /api/ppks - list one row per category relation (admin table).
    POST /api/ppks - create PPKS (body: nik, nama, jenis_kelamin, alamat, desa, kecamatan, kategori_ids[]).
    """
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return PPKSSerializer
        return PPKSKategoriRowSerializer

    def get_queryset(self):
        qs = (
            PPKSKategori.objects
            .select_related('ppks', 'kategori')
            .order_by('ppks__kecamatan', 'ppks__desa', 'ppks__nama')
        )
        search = self.request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(ppks__nama__icontains=search) |
                Q(ppks__nik__icontains=search) |
                Q(ppks__alamat__icontains=search)
            )
        desa = self.request.query_params.get('desa', '').strip()
        if desa:
            qs = qs.filter(ppks__desa__iexact=desa)
        return qs

    def create(self, request, *args, **kwargs):
        ser = PPKSSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        ppks = ser.save()
        kategori_ids = request.data.get('kategori_ids') or []
        for kid in kategori_ids:
            try:
                PPKSKategori.objects.get_or_create(
                    ppks=ppks,
                    kategori_id=int(kid),
                )
            except (ValueError, KategoriPPKS.DoesNotExist):
                pass
        return Response(PPKSSerializer(ppks).data, status=status.HTTP_201_CREATED)


class PPKSDetailView(generics.RetrieveUpdateDestroyAPIView):
    """GET/PUT/DELETE /api/ppks/{id} - by PPKS id (person)."""
    permission_classes = [IsAuthenticated]
    serializer_class = PPKSSerializer
    queryset = PPKS.objects.all()


class UploadExcelView(APIView):
    """POST /api/upload-excel - upload Excel file for import."""
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        file = request.FILES.get('file')
        if not file:
            return Response(
                {'error': 'No file provided. Use form field "file".'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        name = (file.name or '').lower()
        if not (name.endswith('.xlsx') or name.endswith('.xls')):
            return Response(
                {'error': 'Only .xls or .xlsx files are allowed.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            result = import_excel(file, batch_size=5000)
            return Response(result)
        except Exception as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )


class DownloadRekapView(APIView):
    """GET /api/download-rekap - Excel recap of PPKS (one row per category relation)."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        import openpyxl
        from openpyxl.utils import get_column_letter

        qs = (
            PPKSKategori.objects
            .select_related('ppks', 'kategori')
            .order_by('ppks__kecamatan', 'ppks__desa', 'ppks__nama')
        )
        desa = request.query_params.get('desa', '').strip()
        if desa:
            qs = qs.filter(ppks__desa__iexact=desa)

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = 'Rekap PPKS'
        headers = [
            'No', 'Nama', 'NIK', 'Jenis Kelamin', 'Kode PMKS', 'Jenis PMKS',
            'Kecamatan', 'Desa', 'Alamat',
        ]
        for col, h in enumerate(headers, 1):
            ws.cell(row=1, column=col, value=h)
        for row_idx, rel in enumerate(qs, 2):
            ws.cell(row=row_idx, column=1, value=row_idx - 1)
            ws.cell(row=row_idx, column=2, value=rel.ppks.nama)
            ws.cell(row=row_idx, column=3, value=rel.ppks.nik)
            ws.cell(row=row_idx, column=4, value=rel.ppks.jenis_kelamin)
            ws.cell(row=row_idx, column=5, value=rel.kategori.kode_pm)
            ws.cell(row=row_idx, column=6, value=rel.kategori.nama_kategori)
            ws.cell(row=row_idx, column=7, value=rel.ppks.kecamatan)
            ws.cell(row=row_idx, column=8, value=rel.ppks.desa)
            ws.cell(row=row_idx, column=9, value=rel.ppks.alamat)

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)
        filename = f'rekap_ppks_{desa or "semua"}.xlsx'
        response = HttpResponse(
            buf.getvalue(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response
