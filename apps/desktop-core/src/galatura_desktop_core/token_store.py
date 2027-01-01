"""Secure token persistence.

Access and refresh tokens are stored in the operating-system keyring (Windows
Credential Manager, macOS Keychain, Secret Service on Linux). Plain files are
never used. When the keyring is unavailable (for example a CI runner) the store
falls back to process memory only.
"""

from __future__ import annotations

import json
import logging
from typing import Any

try:  # keyring is optional at import time so the package stays importable
    import keyring
    from keyring.errors import KeyringError
except ImportError:  # pragma: no cover - keyring missing in some environments
    keyring = None  # type: ignore[assignment]

    class KeyringError(Exception):  # type: ignore[no-redef]
        pass


logger = logging.getLogger(__name__)

# Windows Credential Manager enforces a 2560-byte UTF-16LE blob limit (~1280 chars).
# Keep each entry well below that limit so large JWTs with many permissions persist cleanly.
_CHUNK_SIZE = 900
_CHUNK_PREFIX = "__galatura_chunks__:"


class TokenStore:
    """Loads and saves the token bundle for one desktop account."""

    def __init__(
        self,
        service: str = "galatura-factory-management",
        account: str = "admin-console",
        *,
        disabled: bool = False,
    ) -> None:
        self.service = service
        self.account = account
        self.disabled = disabled or keyring is None
        self._memory: dict[str, Any] | None = None

        if self.disabled:
            logger.info("Token persistence disabled or keyring unavailable; using memory only.")

    def _chunk_account(self, index: int) -> str:
        return f"{self.account}#{index}"

    def _delete_entry(self, account: str) -> None:
        try:
            keyring.delete_password(self.service, account)
        except KeyringError:
            pass
        except Exception:  # pragma: no cover - platform dependent
            logger.debug("Keyring delete failed for %s", account, exc_info=True)

    def _clear_chunks(self, count: int) -> None:
        for index in range(count):
            self._delete_entry(self._chunk_account(index))

    def _read_raw(self) -> str | None:
        raw = keyring.get_password(self.service, self.account)
        if not raw:
            return None
        if not raw.startswith(_CHUNK_PREFIX):
            return raw
        try:
            count = int(raw[len(_CHUNK_PREFIX) :])
        except ValueError:
            return None
        parts: list[str] = []
        for index in range(count):
            part = keyring.get_password(self.service, self._chunk_account(index))
            if part is None:
                logger.warning("Stored token bundle is missing chunk %s; clearing it.", index)
                self.clear()
                return None
            parts.append(part)
        return "".join(parts)

    def load(self) -> dict[str, Any] | None:
        if self.disabled:
            return self._memory

        try:
            raw = self._read_raw()
        except Exception as exc:  # pragma: no cover - platform dependent (e.g. pywintypes.error)
            logger.warning("Keyring read failed (%s); falling back to memory.", exc)
            return self._memory

        if not raw:
            return None

        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            logger.warning("Stored token bundle is corrupt; clearing it.")
            self.clear()
            return None

    def save(self, tokens: dict[str, Any]) -> None:
        self._memory = dict(tokens)
        if self.disabled:
            return

        payload = json.dumps(tokens)
        try:
            existing_meta = keyring.get_password(self.service, self.account)
            old_count = 0
            if existing_meta and existing_meta.startswith(_CHUNK_PREFIX):
                try:
                    old_count = int(existing_meta[len(_CHUNK_PREFIX) :])
                except ValueError:
                    old_count = 0

            if len(payload) <= _CHUNK_SIZE:
                keyring.set_password(self.service, self.account, payload)
                if old_count:
                    self._clear_chunks(old_count)
                return

            chunks = [payload[i : i + _CHUNK_SIZE] for i in range(0, len(payload), _CHUNK_SIZE)]
            for index, chunk in enumerate(chunks):
                keyring.set_password(self.service, self._chunk_account(index), chunk)
            keyring.set_password(self.service, self.account, f"{_CHUNK_PREFIX}{len(chunks)}")
            if old_count > len(chunks):
                for index in range(len(chunks), old_count):
                    self._delete_entry(self._chunk_account(index))
        except Exception as exc:  # pragma: no cover - platform dependent (e.g. pywintypes.error)
            logger.warning("Keyring write failed (%s); keeping tokens in memory only.", exc)

    def clear(self) -> None:
        self._memory = None
        if self.disabled:
            return
        try:
            raw = keyring.get_password(self.service, self.account)
            if raw and raw.startswith(_CHUNK_PREFIX):
                try:
                    self._clear_chunks(int(raw[len(_CHUNK_PREFIX) :]))
                except ValueError:
                    pass
        except Exception:  # pragma: no cover - platform dependent
            logger.debug("Keyring inspect failed during clear", exc_info=True)
        self._delete_entry(self.account)
