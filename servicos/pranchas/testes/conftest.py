import os
from pathlib import Path

import pytest


def pytest_collection_modifyitems(items):
    pasta = os.environ.get("PRANCHAS_MODELOS")
    if pasta and Path(pasta).is_dir():
        return
    motivo = (
        f"PRANCHAS_MODELOS aponta para pasta inexistente: {pasta}" if pasta
        else "PRANCHAS_MODELOS não definida: sem os modelos reais de teste"
    )
    for item in items:
        if item.get_closest_marker("real"):
            item.add_marker(pytest.mark.skip(reason=motivo))
