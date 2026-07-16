import os
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'service_market.settings')

from django.core.asgi import get_asgi_application

# Initialize Django ASGI app first - this also calls django.setup()
django_asgi_app = get_asgi_application()

# Import routing AFTER django is fully initialized
from channels.routing import ProtocolTypeRouter, URLRouter
from channels.auth import AuthMiddlewareStack
from service.routing import websocket_urlpatterns


class SecurityHeadersASGIMiddleware:
    """
    Django's SecurityMiddleware (SECURE_CONTENT_TYPE_NOSNIFF, etc.) only runs
    on the WSGI/HTTP path, so the WebSocket handshake response (the HTTP
    101/`websocket.accept` message) never gets those headers. This thin ASGI
    wrapper injects the same security headers directly into the WebSocket
    handshake response, regardless of the installed Channels version's
    `accept(headers=...)` support.
    """

    EXTRA_HEADERS = [
        (b"x-content-type-options", b"nosniff"),
        (b"cache-control", b"no-store"),
    ]

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") != "websocket":
            return await self.app(scope, receive, send)

        async def send_wrapper(message):
            if message.get("type") == "websocket.accept":
                headers = list(message.get("headers") or [])
                existing_names = {name.lower() for name, _ in headers}
                for name, value in self.EXTRA_HEADERS:
                    if name not in existing_names:
                        headers.append((name, value))
                message = {**message, "headers": headers}
            await send(message)

        return await self.app(scope, receive, send_wrapper)


application = ProtocolTypeRouter({
    "http": django_asgi_app,
    "websocket": SecurityHeadersASGIMiddleware(
        AuthMiddlewareStack(
            URLRouter(websocket_urlpatterns)
        )
    ),
})
