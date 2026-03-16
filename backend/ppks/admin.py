from django.contrib import admin
from .models import PPKS, KategoriPPKS, PPKSKategori


@admin.register(KategoriPPKS)
class KategoriPPKSAdmin(admin.ModelAdmin):
    list_display = ('kode_pm', 'nama_kategori')


@admin.register(PPKS)
class PPKSAdmin(admin.ModelAdmin):
    list_display = ('nik', 'nama', 'desa', 'kecamatan')
    list_filter = ('kecamatan', 'desa')
    search_fields = ('nik', 'nama', 'alamat')


@admin.register(PPKSKategori)
class PPKSKategoriAdmin(admin.ModelAdmin):
    list_display = ('ppks', 'kategori')
    list_filter = ('kategori',)
    search_fields = ('ppks__nik', 'ppks__nama')
