import random
import string
from datetime import datetime

DEPT_CODES = {
    "Roads": "ROA",
    "Electricity": "ELE",
    "Water": "WAT",
    "Sanitation": "SAN",
    "Police": "POL",
    "Health": "HLT",
    "Education": "EDU",
    "Other": "OTH",
}


def generate_ticket_id(department: str) -> str:
    year = datetime.utcnow().strftime("%y")
    code = DEPT_CODES.get(department, "OTH")
    number = random.randint(100000, 999999)
    return f"CC-{year}-{code}-{number}"
