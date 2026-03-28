from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import Pegawai, KategoriPPKS, UploadHistory, PPKS, PPKSKategori


@admin.register(Pegawai)
class PegawaiAdmin(UserAdmin):
    model         = Pegawai
    list_display  = ('nip', 'nama', 'email', 'is_staff', 'is_active')
    search_fields = ('nip', 'nama')
    ordering      = ('nip',)
    fieldsets = (
        (None,           {'fields': ('nip', 'password')}),
        ('Info Pribadi', {'fields': ('nama', 'email')}),
        ('Hak Akses',    {'fields': ('is_staff', 'is_active', 'is_superuser', 'groups', 'user_permissions')}),
    )
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('nip', 'nama', 'email', 'password1', 'password2', 'is_staff'),
        }),
    )


@admin.register(KategoriPPKS)
class KategoriAdmin(admin.ModelAdmin):
    list_display  = ('kode_pm', 'nama_kategori')
    search_fields = ('kode_pm', 'nama_kategori')


@admin.register(UploadHistory)
class UploadHistoryAdmin(admin.ModelAdmin):
    list_display  = ('file_name', 'uploaded_by', 'uploaded_at', 'status', 'total_rows')
    search_fields = ('file_name',)


@admin.register(PPKS)
class PPKSAdmin(admin.ModelAdmin):
    list_display  = ('nik', 'nama', 'kecamatan', 'desa')
    search_fields = ('nik', 'nama')


@admin.register(PPKSKategori)
class PPKSKategoriAdmin(admin.ModelAdmin):
    list_display  = ('ppks', 'kategori')
    search_fields = ('ppks__nik', 'ppks__nama')