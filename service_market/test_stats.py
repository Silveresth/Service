import os, django, traceback
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'service_market.settings')
django.setup()

from django.contrib.auth import get_user_model
User = get_user_model()

users = User.objects.filter(type_compte='prestataire')[:1]
if not users:
    print('No prestataire user found')
else:
    user = users[0]
    print(f'Testing with user: {user.username}')

    from rest_framework.test import APIRequestFactory
    from rest_framework.request import Request
    from rest_framework.parsers import JSONParser
    from service.views import PrestataireViewSet

    factory = APIRequestFactory()
    raw_request = factory.get('/api/prestataires/stats/')
    raw_request.user = user

    drf_request = Request(raw_request, parsers=[JSONParser()])
    drf_request.user = user

    try:
        view = PrestataireViewSet()
        view.request = drf_request
        view.format_kwarg = None
        response = view.stats(drf_request)
        print(f'Status: {response.status_code}')
        print(f'Data keys: {list(response.data.keys())}')
    except Exception as e:
        print(f'ERROR: {e}')
        traceback.print_exc()
