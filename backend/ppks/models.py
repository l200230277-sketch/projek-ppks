"""
PPKS GIS - Database models.
One NIK = one person; categories stored in KategoriPPKS / PPKSKategori.
"""
from django.db import models


class KategoriPPKS(models.Model):
    """PPKS category (e.g. Fakir Miskin, Difabel)."""
    kode_pm = models.CharField(max_length=50, unique=True, db_index=True)
    nama_kategori = models.CharField(max_length=255)

    class Meta:
        db_table = 'ppks_kategori_ppks'
        verbose_name = 'Kategori PPKS'
        verbose_name_plural = 'Kategori PPKS'

    def __str__(self):
        return f"{self.kode_pm} - {self.nama_kategori}"


class PPKS(models.Model):
    """One record per person (unique NIK)."""
    nik = models.CharField(max_length=32, unique=True, db_index=True)
    nama = models.CharField(max_length=255)
    jenis_kelamin = models.CharField(max_length=50, blank=True)
    alamat = models.TextField(blank=True)
    desa = models.CharField(max_length=255, blank=True, db_index=True)
    kecamatan = models.CharField(max_length=255, blank=True, db_index=True)
    latitude = models.DecimalField(
        max_digits=12, decimal_places=8, null=True, blank=True
    )
    longitude = models.DecimalField(
        max_digits=12, decimal_places=8, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    categories = models.ManyToManyField(
        KategoriPPKS,
        through='PPKSKategori',
        related_name='ppks_list',
        blank=True,
    )

    class Meta:
        db_table = 'ppks_ppks'
        verbose_name = 'PPKS'
        verbose_name_plural = 'PPKS'
        indexes = [
            models.Index(fields=['desa']),
            models.Index(fields=['kecamatan']),
            models.Index(fields=['nik']),
        ]

    def __str__(self):
        return f"{self.nik} - {self.nama}"


class PPKSKategori(models.Model):
    """Junction: one person can have multiple PPKS categories."""
    ppks = models.ForeignKey(
        PPKS, on_delete=models.CASCADE, related_name='ppks_kategori_set'
    )
    kategori = models.ForeignKey(
        KategoriPPKS, on_delete=models.CASCADE, related_name='ppks_kategori_set'
    )

    class Meta:
        db_table = 'ppks_ppks_kategori'
        unique_together = [('ppks', 'kategori')]
        verbose_name = 'PPKS-Kategori'
        verbose_name_plural = 'PPKS-Kategori'

    def __str__(self):
        return f"{self.ppks.nik} - {self.kategori.nama_kategori}"
