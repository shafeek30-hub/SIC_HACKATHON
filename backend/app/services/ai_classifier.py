"""
AI Classifier Service
Falls back to rule-based classification when OpenAI key is not set.
"""
import re
from typing import Dict, Any
from app.core.config import settings

# ── Rule-based fallback ────────────────────────────────────────────────────────
KEYWORDS = {
    "Roads": ["pothole", "road", "footpath", "pavement", "street damage", "crack", "divider", "broken tile"],
    "Electricity": ["electricity", "electric", "power", "streetlight", "street light", "wire", "transformer", "outage", "blackout"],
    "Water": ["water", "sewage", "drain", "overflow", "pipe", "leakage", "flood", "sewer"],
    "Sanitation": ["garbage", "waste", "trash", "litter", "dumping", "sanitation", "sweeping", "dirty"],
    "Police": ["illegal", "parking", "crime", "theft", "harassment", "police", "traffic", "encroachment"],
    "Health": ["hospital", "clinic", "health", "disease", "mosquito", "dengue", "malaria", "medical"],
    "Education": ["school", "college", "teacher", "education", "student", "library"],
}

PRIORITY_KEYWORDS = {
    "critical": ["urgent", "emergency", "accident", "injury", "dangerous", "raw sewage", "health hazard", "overflow"],
    "high": ["major", "serious", "pothole", "broken", "non-functional", "week", "days"],
    "low": ["minor", "small", "cosmetic", "slight"],
}


def _rule_classify(text: str) -> Dict[str, Any]:
    text_lower = text.lower()
    category = "Other"
    for dept, kws in KEYWORDS.items():
        if any(kw in text_lower for kw in kws):
            category = dept
            break

    priority = "medium"
    for p, kws in PRIORITY_KEYWORDS.items():
        if any(kw in text_lower for kw in kws):
            priority = p
            break

    return {"category": category, "priority": priority, "confidence": 0.7, "source": "rule_based"}


def classify_complaint(title: str, description: str) -> Dict[str, Any]:
    text = f"{title} {description}"
    if settings.OPENAI_API_KEY:
        try:
            return _openai_classify(text)
        except Exception:
            pass
    return _rule_classify(text)


def _openai_classify(text: str) -> Dict[str, Any]:
    import openai
    client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)
    prompt = f"""
You are a civic complaint classifier for an Indian city government system.
Analyze the complaint and return JSON with:
- category: one of [Roads, Electricity, Water, Sanitation, Police, Health, Education, Other]
- priority: one of [low, medium, high, critical]
- confidence: float 0-1
- reason: brief one-line explanation

Complaint: {text}

Return ONLY valid JSON, no extra text.
"""
    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[{"role": "user", "content": prompt}],
        max_tokens=150,
        temperature=0.2,
    )
    import json
    result = json.loads(response.choices[0].message.content)
    result["source"] = "openai"
    return result


# ── Chat AI ────────────────────────────────────────────────────────────────────
CHAT_RESPONSES = {
    "roads": {
        "reply": "🛣️ I've detected a **Roads & Infrastructure** issue.\n\nPriority: **High**\nCategory: Road Damage / Footpath\n\nI've pre-filled the complaint form. Shall I also detect your GPS location?",
        "autofill": {"department": "Roads", "priority": "high", "title": "Road damage / pothole complaint"},
    },
    "electricity": {
        "reply": "⚡ This looks like an **Electricity** issue.\n\nPriority: **Medium**\nCategory: Street Lighting / Power Supply\n\nForm pre-filled! Do you want to attach a photo of the issue?",
        "autofill": {"department": "Electricity", "priority": "medium", "title": "Electricity / lighting complaint"},
    },
    "water": {
        "reply": "💧 Detected a **Water & Sewerage** issue.\n\nPriority: **Critical** (health risk)\nCategory: Sewage / Water Supply\n\nThis has been flagged as high priority. The form is ready.",
        "autofill": {"department": "Water", "priority": "critical", "title": "Water / sewage issue"},
    },
    "sanitation": {
        "reply": "🗑️ This is a **Sanitation** issue.\n\nPriority: **High**\nCategory: Waste Collection / Cleanliness\n\nForm pre-filled. I recommend attaching a photo for faster resolution.",
        "autofill": {"department": "Sanitation", "priority": "high", "title": "Garbage / waste collection complaint"},
    },
    "police": {
        "reply": "🚔 This appears to be a **Police / Law Enforcement** issue.\n\nPriority: **Medium**\nCategory: Illegal Activity / Public Safety\n\nForm pre-filled. Please describe the incident clearly.",
        "autofill": {"department": "Police", "priority": "medium", "title": "Police / public safety complaint"},
    },
}

KEYWORD_TO_TYPE = {
    "pothole": "roads", "road": "roads", "footpath": "roads", "pavement": "roads",
    "light": "electricity", "electricity": "electricity", "power": "electricity", "wire": "electricity",
    "water": "water", "sewage": "water", "drain": "water", "overflow": "water",
    "garbage": "sanitation", "waste": "sanitation", "trash": "sanitation", "litter": "sanitation",
    "parking": "police", "illegal": "police", "crime": "police", "theft": "police",
}


def chat_with_ai(message: str, context: dict) -> Dict[str, Any]:
    if settings.OPENAI_API_KEY:
        try:
            return _openai_chat(message, context)
        except Exception:
            pass
    return _rule_chat(message)


def _rule_chat(message: str) -> Dict[str, Any]:
    lower = message.lower()
    for kw, dtype in KEYWORD_TO_TYPE.items():
        if kw in lower:
            resp = CHAT_RESPONSES[dtype]
            return {"reply": resp["reply"], "autofill": resp["autofill"]}

    return {
        "reply": (
            "I've analyzed your complaint. Could you clarify:\n\n"
            "1. What type of civic issue is this? (Roads, Water, Electricity, Sanitation, Police)\n"
            "2. How urgent is it? (low / medium / high / critical)\n"
            "3. What's the approximate location?\n\n"
            "This helps me route your complaint to the right department faster! 🎯"
        ),
        "autofill": None,
    }


def _openai_chat(message: str, context: dict) -> Dict[str, Any]:
    import openai, json
    client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)
    system_prompt = """You are CivicAI, a helpful assistant for an Indian e-governance grievance platform.
Help citizens file complaints. When you identify the issue type, respond with JSON:
{
  "reply": "your helpful response with emoji and markdown",
  "autofill": {"department": "...", "priority": "...", "title": "..."}
}
Departments: Roads, Electricity, Water, Sanitation, Police, Health, Education, Other
Priority: low, medium, high, critical
If unclear, ask clarifying questions (autofill: null).
Always respond in JSON format only."""

    response = client.chat.completions.create(
        model="gpt-3.5-turbo",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": message},
        ],
        max_tokens=400,
        temperature=0.5,
    )
    return json.loads(response.choices[0].message.content)
