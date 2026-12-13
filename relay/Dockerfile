FROM python:3.12-slim
WORKDIR /app/relay
COPY requirements.txt .
RUN python3 -m pip install --no-cache-dir --disable-pip-version-check -r requirements.txt
COPY server.py .
USER 10001:10001
EXPOSE 8080
CMD ["python3", "-B", "server.py"]
