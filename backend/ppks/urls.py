from django.urls import path
from . import views
from .views import DownloadUploadedFileView 

urlpatterns = [
    path('wilayah', views.WilayahListView.as_view()),
    path('statistik-desa', views.StatistikDesaView.as_view()),
    path('kategori', views.KategoriListView.as_view()),
    path('auth/login', views.LoginView.as_view()),
    path('statistik-kecamatan', views.StatistikKecamatanView.as_view()),
    path('ppks-by-desa', views.PPKSByDesaView.as_view()),
    path('ppks', views.PPKSListCreateView.as_view()),
    path('ppks/<int:pk>', views.PPKSDetailView.as_view()),
    path('upload-history', views.UploadHistoryListCreateView.as_view()),
    path('upload-history/<int:pk>', views.UploadHistoryDetailView.as_view()),
    path('upload-excel', views.UploadExcelView.as_view()),
    path('download-rekap', views.DownloadRekapView.as_view()),
    path('download-file/<int:pk>', DownloadUploadedFileView.as_view()),
]