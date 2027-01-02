"""Bounded trainer designs shared by the platform profile and the campus room."""
import re
from typing import Annotated, TypeGuard

from pydantic import StringConstraints


# base[.outfitRGB.hairRGB.skin.pattern.hairstyle[.accessory]], also used by the browser sprite compositor.
_DESIGN = r"^(cyan|amber|rose|emerald|indigo|coral)(\.[0-9a-f]{6}\.[0-9a-f]{6}\.[0-5]\.[0-8]\.([0-9]|1[01])(\.([1-9]|10))?)?$"
_MAX_LENGTH = 31
TrainerAvatar = Annotated[str, StringConstraints(strict=True, max_length=_MAX_LENGTH, pattern=_DESIGN)]


def is_trainer_avatar(value: object) -> TypeGuard[TrainerAvatar]:
    return isinstance(value, str) and len(value) <= _MAX_LENGTH and re.fullmatch(_DESIGN, value) is not None


def saved_trainer_avatar(profile: dict | None) -> TrainerAvatar | None:
    avatar = (profile or {}).get("trainer_avatar")
    return avatar if is_trainer_avatar(avatar) else None
