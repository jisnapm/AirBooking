from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from accounts.models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("username", "email", "approval_status", "is_staff")
    list_filter = ("approval_status", "is_staff")
    fieldsets = UserAdmin.fieldsets + (
        ("Approval", {"fields": ("approval_status",)}),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        (None, {"fields": ("email", "approval_status")}),
    )