from dotenv import load_dotenv
import os
import psycopg2

load_dotenv()
url = os.environ["DATABASE_URL"]
conn = psycopg2.connect(url)
cur = conn.cursor()
cur.execute("SELECT count(*) FROM districts;")
print("DB connected. Districts:", cur.fetchone()[0])
conn.close()
