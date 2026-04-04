#!/bin/bash
cd /home/alex/Документы/nebula
python -m uvicorn server:app --host 0.0.0.0 --port 9001
