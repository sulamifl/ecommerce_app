from django.shortcuts import render


def index(request):
    """Single page application shell for the SuperCart storefront."""
    return render(request, 'storefront/index.html')
