from django.urls import path
from . import views

urlpatterns = [
    # Public
    path('wilayah', views.WilayahListView.as_view()),
    path('statistik-desa', views.StatistikDesaView.as_view()),
    path('kategori', views.KategoriListView.as_view()),
    # Auth
    path('auth/login', views.LoginView.as_view()),
    # Admin
    path('ppks', views.PPKSListCreateView.as_view()),
    path('ppks/<int:pk>', views.PPKSDetailView.as_view()),
    path('upload-excel', views.UploadExcelView.as_view()),
    path('download-rekap', views.DownloadRekapView.as_view()),
]
