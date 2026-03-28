import io
import os
from django.db.models import Count, Q
from django.http import HttpResponse
from django.contrib.auth import get_user_model
from rest_framework import status, generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import PPKS, KategoriPPKS, PPKSKategori, UploadHistory
from .serializers import (
    KategoriPPKSSerializer,
    PPKSSerializer,
    PPKSKategoriRowSerializer,
    PPKSByDesaSerializer,
    UploadHistorySerializer,
)
from .services.excel_importer import import_excel

User = get_user_model()


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    username_field = User.USERNAME_FIELD  

    def validate(self, attrs):
        data = super().validate(attrs)
        data['user'] = self.user.nip
        return data


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]
    serializer_class = CustomTokenObtainPairSerializer

class WilayahListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        kecamatan = list(
            PPKS.objects.values_list('kecamatan', flat=True)
            .distinct().order_by('kecamatan')
        )
        kecamatan = [k for k in kecamatan if k]
        desa = list(
            PPKS.objects.values_list('desa', flat=True)
            .distinct().order_by('desa')
        )
        desa = [d for d in desa if d]
        return Response({'kecamatan': kecamatan, 'desa': desa})


class KategoriListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        qs = KategoriPPKS.objects.all().order_by('kode_pm')
        ser = KategoriPPKSSerializer(qs, many=True)
        return Response(ser.data)


class StatistikDesaView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        totals = (
            PPKS.objects.values('desa', 'kecamatan')
            .annotate(total_ppks=Count('id'))
            .order_by('kecamatan', 'desa')
        )
        cat_counts = (
            PPKSKategori.objects
            .values('ppks__desa', 'ppks__kecamatan', 'kategori__nama_kategori')
            .annotate(cnt=Count('id'))
            .order_by('ppks__kecamatan', 'ppks__desa')
        )
        by_key = {}
        for t in totals:
            key = (t['desa'] or '', t['kecamatan'] or '')
            by_key[key] = {
                'desa': key[0], 'kecamatan': key[1],
                'total_ppks': t['total_ppks'], 'kategori': {},
            }
        for c in cat_counts:
            key = (c['ppks__desa'] or '', c['ppks__kecamatan'] or '')
            if key not in by_key:
                by_key[key] = {'desa': key[0], 'kecamatan': key[1], 'total_ppks': 0, 'kategori': {}}
            name = c['kategori__nama_kategori'] or 'Lainnya'
            by_key[key]['kategori'][name] = c['cnt']
        return Response(list(by_key.values()))


class StatistikKecamatanView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        rows = (
            PPKS.objects
            .exclude(kecamatan__isnull=True).exclude(kecamatan__exact='')
            .values('kecamatan').annotate(total_ppks=Count('id')).order_by('kecamatan')
        )
        return Response(list(rows))


class PPKSByDesaView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PPKSByDesaSerializer

    def get_queryset(self):
        desa = (self.request.query_params.get('desa') or '').strip()
        qs = (
            PPKSKategori.objects
            .select_related('ppks', 'kategori')
            .order_by('ppks__nama', 'ppks__nik', 'kategori__nama_kategori')
        )
        if desa:
            qs = qs.filter(ppks__desa__iexact=desa)
        return qs

class UploadHistoryListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = UploadHistorySerializer
    queryset = UploadHistory.objects.all().order_by('-uploaded_at')


class UploadHistoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = UploadHistorySerializer
    queryset = UploadHistory.objects.all()

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        if instance.file:
            try:
                if os.path.isfile(instance.file.path):
                    os.remove(instance.file.path)
            except Exception:
                pass

        niks_this_upload = set(
            PPKS.objects.filter(upload=instance).values_list('nik', flat=True)
        )
        niks_in_other_uploads = set(
            PPKS.objects.filter(nik__in=niks_this_upload)
            .exclude(upload=instance)
            .values_list('nik', flat=True)
        )
        niks_to_delete = niks_this_upload - niks_in_other_uploads
        ppks_qs = PPKS.objects.filter(upload=instance, nik__in=niks_to_delete)
        deleted_count = ppks_qs.count()
        ppks_qs.delete()

        instance.delete()
        return Response(
            {'deleted_ppks': deleted_count, 'skipped_shared': len(niks_in_other_uploads)},
            status=status.HTTP_200_OK,
        )


class PPKSListCreateView(generics.ListCreateAPIView):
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
                PPKSKategori.objects.get_or_create(ppks=ppks, kategori_id=int(kid))
            except (ValueError, KategoriPPKS.DoesNotExist):
                pass
        return Response(PPKSSerializer(ppks).data, status=status.HTTP_201_CREATED)


class PPKSDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = PPKSSerializer
    queryset = PPKS.objects.all()


class UploadExcelView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        file = request.FILES.get('file')
        if not file:
            return Response({'error': 'No file provided.'}, status=status.HTTP_400_BAD_REQUEST)
        name = (file.name or '').lower()
        if not (name.endswith('.xlsx') or name.endswith('.xls')):
            return Response({'error': 'Only .xls or .xlsx files are allowed.'}, status=status.HTTP_400_BAD_REQUEST)

        history = UploadHistory.objects.create(
            file_name=file.name or 'upload.xlsx',
            total_rows=0,
            status=UploadHistory.Status.PROCESSING,
            file=file,
            uploaded_by=request.user,
        )

        try:
            from django.db import transaction
            with transaction.atomic():
                PPKS.objects.all().delete()
                result = import_excel(file, batch_size=5000, upload_id=history.pk)

            total_rows = int(result.get('total_rows', 0)) if isinstance(result, dict) else 0
            UploadHistory.objects.filter(pk=history.pk).update(
                total_rows=total_rows,
                status=UploadHistory.Status.SUCCESS,
            )
            return Response(result)

        except Exception as e:
            UploadHistory.objects.filter(pk=history.pk).update(status=UploadHistory.Status.FAILED)
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)

class DownloadUploadedFileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            history = UploadHistory.objects.get(pk=pk)
        except UploadHistory.DoesNotExist:
            return Response({'error': 'File tidak ditemukan.'}, status=status.HTTP_404_NOT_FOUND)

        if not history.file:
            return Response({'error': 'File asli tidak tersedia untuk upload ini.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            with open(history.file.path, 'rb') as f:
                content = f.read()
        except FileNotFoundError:
            return Response({'error': 'File fisik tidak ditemukan di server.'}, status=status.HTTP_404_NOT_FOUND)

        ext = os.path.splitext(history.file_name)[1].lower()
        if ext == '.xls':
            content_type = 'application/vnd.ms-excel'
        else:
            content_type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

        response = HttpResponse(content, content_type=content_type)
        response['Content-Disposition'] = f'attachment; filename="{history.file_name}"'
        return response

class DownloadRekapView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        import openpyxl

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
        headers = ['No', 'Nama', 'NIK', 'Jenis Kelamin', 'Kode PMKS', 'Jenis PMKS', 'Kecamatan', 'Desa', 'Alamat']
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

        response = HttpResponse(
            buf.read(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        )
        response['Content-Disposition'] = 'attachment; filename="rekap_ppks.xlsx"'
        return response