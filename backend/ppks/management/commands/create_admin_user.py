from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

User = get_user_model()


class Command(BaseCommand):
    help = 'Create admin user (username=admin, password=dinsos123) for JWT login.'

    def handle(self, *args, **options):
        username = 'admin'
        password = 'dinsos123'
        if User.objects.filter(username=username).exists():
            self.stdout.write(self.style.WARNING(f'User "{username}" already exists.'))
            return
        User.objects.create_superuser(username=username, password=password)
        self.stdout.write(self.style.SUCCESS(f'Created user "{username}" with password "{password}".'))
