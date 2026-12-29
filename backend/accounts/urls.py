from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import AvatarView, LoginView, RegisterView, UserProfileView

urlpatterns = [
    path('auth/login/', LoginView.as_view(), name='token_obtain_pair'),
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('users/profile/', UserProfileView.as_view(), name='user-profile'),
    path('users/profile/avatar/', AvatarView.as_view(), name='user-avatar'),
]
