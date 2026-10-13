from fastapi import FastAPI

app = FastAPI()

@app.get("/")
def home():
    return {"message":"Hello from Educycle"}


@app.get("/health")
def health():
    return {"message","Helth is ok"}