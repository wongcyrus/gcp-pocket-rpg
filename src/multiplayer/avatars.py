"""Trainer presets shared by the platform profile and the campus room."""
from typing import Literal, TypeGuard, get_args


TrainerAvatar = Literal["cyan", "amber", "rose", "emerald", "indigo", "coral"]
_PRESETS = get_args(TrainerAvatar)


def is_trainer_avatar(value: object) -> TypeGuard[TrainerAvatar]:
    return isinstance(value, str) and value in _PRESETS


def saved_trainer_avatar(profile: dict | None) -> TrainerAvatar | None:
    avatar = (profile or {}).get("trainer_avatar")
    return avatar if is_trainer_avatar(avatar) else None
