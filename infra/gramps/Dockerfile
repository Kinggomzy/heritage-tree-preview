# Official Gramps Web 26.11.2 multi-architecture image, verified from its registry manifest.
FROM ghcr.io/gramps-project/grampsweb@sha256:80a1d75ca0f67f9203aecca60f7639312a2769fe0af45b34608b0add64f7c07f

# Keep the upstream frontend/core/addons intact and align only the selected API patch release.
COPY requirements.txt /tmp/platform-gramps-requirements.txt
RUN /venv/bin/pip install --no-cache-dir --no-deps --require-hashes \
      -r /tmp/platform-gramps-requirements.txt \
    && /venv/bin/pip check \
    && /venv/bin/python -c "import importlib.metadata as m; assert m.version('gramps-webapi') == '3.25.3'" \
    && rm /tmp/platform-gramps-requirements.txt

LABEL org.opencontainers.image.title="Genealogy Platform Gramps integration" \
      org.opencontainers.image.version="web26.11.2-api3.25.3"
