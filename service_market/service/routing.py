from django.urls import re_path
from .consumers import ChatConsumer, NotificationConsumer, CallConsumer

websocket_urlpatterns = [
    re_path(r'ws/chat/(?P<reservation_id>\d+)/$', ChatConsumer.as_asgi()),
    re_path(r'ws/call/(?P<reservation_id>\d+)/$', CallConsumer.as_asgi()),
    re_path(r'ws/notifications/$', NotificationConsumer.as_asgi()),
]

