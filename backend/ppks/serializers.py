"""
Serializers for PPKS API.
Admin table: one row per category relation (id, nama, nik, jk, kode_pmks, jenis_pmks, kecamatan, desa, alamat).
"""
from rest_framework import serializers
from .models import PPKS, KategoriPPKS, PPKSKategori


class KategoriPPKSSerializer(serializers.ModelSerializer):
    class Meta:
        model = KategoriPPKS
        fields = ('id', 'kode_pm', 'nama_kategori')


class PPKSSerializer(serializers.ModelSerializer):
    class Meta:
        model = PPKS
        fields = (
            'id', 'nik', 'nama', 'jenis_kelamin', 'alamat',
            'desa', 'kecamatan', 'latitude', 'longitude', 'created_at'
        )


class PPKSKategoriRowSerializer(serializers.ModelSerializer):
    """One row per category relation for admin table. Outputs jk for existing UI."""
    nama = serializers.CharField(source='ppks.nama', read_only=True)
    nik = serializers.CharField(source='ppks.nik', read_only=True)
    jk = serializers.CharField(source='ppks.jenis_kelamin', read_only=True)
    kode_pmks = serializers.CharField(source='kategori.kode_pm', read_only=True)
    jenis_pmks = serializers.CharField(source='kategori.nama_kategori', read_only=True)
    kecamatan = serializers.CharField(source='ppks.kecamatan', read_only=True)
    desa = serializers.CharField(source='ppks.desa', read_only=True)
    alamat = serializers.CharField(source='ppks.alamat', read_only=True)

    class Meta:
        model = PPKSKategori
        fields = (
            'id', 'nama', 'nik', 'jk', 'kode_pmks', 'jenis_pmks',
            'kecamatan', 'desa', 'alamat'
        )


class StatistikDesaSerializer(serializers.Serializer):
    """Public map: per-desa stats with category breakdown."""
    desa = serializers.CharField()
    kecamatan = serializers.CharField()
    total_ppks = serializers.IntegerField()
    kategori = serializers.DictField(child=serializers.IntegerField())
