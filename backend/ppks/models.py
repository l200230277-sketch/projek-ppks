from django.db import models
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin


class PegawaiManager(BaseUserManager):
    def create_user(self, nip, password=None, **extra_fields):
        if not nip:
            raise ValueError('NIP wajib diisi')
        user = self.model(nip=nip, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, nip, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        return self.create_user(nip, password, **extra_fields)


class Pegawai(AbstractBaseUser, PermissionsMixin):
    nip       = models.CharField(max_length=20, unique=True)
    nama      = models.CharField(max_length=100)
    email     = models.EmailField(blank=True)
    is_active = models.BooleanField(default=True)
    is_staff  = models.BooleanField(default=False)

    USERNAME_FIELD  = 'nip'
    REQUIRED_FIELDS = ['nama']
    objects = PegawaiManager()

    class Meta:
        db_table        = 'ppks_pegawai'
        verbose_name    = 'Pegawai'
        verbose_name_plural = 'Pegawai'

    def __str__(self):
        return f'{self.nip} - {self.nama}'



class KategoriPPKS(models.Model):
    kode_pm       = models.CharField(max_length=50, unique=True, db_index=True)
    nama_kategori = models.CharField(max_length=255)

    class Meta:
        db_table        = 'ppks_kategori_ppks'
        verbose_name    = 'Kategori PPKS'
        verbose_name_plural = 'Kategori PPKS'

    def __str__(self):
        return f"{self.kode_pm} - {self.nama_kategori}"


class UploadHistory(models.Model):
    class Status(models.TextChoices):
        SUCCESS    = 'success',    'Success'
        FAILED     = 'failed',     'Failed'
        PROCESSING = 'processing', 'Processing'

    file_name   = models.CharField(max_length=255)
    uploaded_at = models.DateTimeField(auto_now_add=True, db_index=True)
    total_rows  = models.IntegerField(default=0)
    status      = models.CharField(
        max_length=32,
        choices=Status.choices,
        default=Status.PROCESSING,
        db_index=True,
    )
    file        = models.FileField(upload_to='uploads/', null=True, blank=True)
    uploaded_by = models.ForeignKey(      
        'Pegawai',
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='uploads',
    )

    class Meta:
        db_table        = 'ppks_upload_history'
        verbose_name    = 'Upload History'
        verbose_name_plural = 'Upload History'

    def __str__(self):
        return f"{self.file_name} ({self.status})"


class PPKS(models.Model):
    nik           = models.CharField(max_length=32, unique=True, db_index=True)
    nama          = models.CharField(max_length=255)
    jenis_kelamin = models.CharField(max_length=50, blank=True)
    alamat        = models.TextField(blank=True)
    desa          = models.CharField(max_length=255, blank=True, db_index=True)
    kecamatan     = models.CharField(max_length=255, blank=True, db_index=True)
    latitude      = models.DecimalField(max_digits=12, decimal_places=8, null=True, blank=True)
    longitude     = models.DecimalField(max_digits=12, decimal_places=8, null=True, blank=True)
    created_at    = models.DateTimeField(auto_now_add=True)
    upload        = models.ForeignKey(
        UploadHistory,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='ppks_records',
    )
    categories    = models.ManyToManyField(
        KategoriPPKS,
        through='PPKSKategori',
        related_name='ppks_list',
        blank=True,
    )

    class Meta:
        db_table = 'ppks_ppks'
        verbose_name        = 'PPKS'
        verbose_name_plural = 'PPKS'
        indexes = [
            models.Index(fields=['desa']),
            models.Index(fields=['kecamatan']),
            models.Index(fields=['nik']),
        ]

    def __str__(self):
        return f"{self.nik} - {self.nama}"


class PPKSKategori(models.Model):
    ppks     = models.ForeignKey(PPKS,        on_delete=models.CASCADE, related_name='ppks_kategori_set')
    kategori = models.ForeignKey(KategoriPPKS, on_delete=models.CASCADE, related_name='ppks_kategori_set')

    class Meta:
        db_table      = 'ppks_ppks_kategori'
        unique_together = [('ppks', 'kategori')]
        verbose_name        = 'PPKS-Kategori'
        verbose_name_plural = 'PPKS-Kategori'

    def __str__(self):
        return f"{self.ppks.nik} - {self.kategori.nama_kategori}"