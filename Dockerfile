FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /srv

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

# The app does not run as root. The data folder must belong to user 10001.
RUN useradd --uid 10001 --no-create-home quiz && mkdir -p /app/data && chown quiz /app/data
USER quiz

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --start-interval=1s CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:5000/api/health', timeout=4)"]

# One process only: the live games are kept in its memory.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "5000", "--proxy-headers", "--forwarded-allow-ips", "*", "--no-server-header", "--log-level", "warning"]
