FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
VOLUME ["/app/nebula.db", "/app/uploads"]
EXPOSE 9000
CMD ["python", "server.py"]
