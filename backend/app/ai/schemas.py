from pydantic import BaseModel, Field

from app.ai.prompts import AIMode


class AIStatusResponse(BaseModel):
    configured: bool
    model: str
    provider: str = "google-gemini"


class AIExplainRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=200)
    level: str = Field(default="balanced", max_length=64)
    question: str = Field(default="", max_length=1000)


class AIHintRequest(BaseModel):
    problem: str = Field(min_length=4, max_length=2000)
    learner_attempt: str = Field(default="", max_length=2000)
    hint_level: int = Field(default=1, ge=1, le=3)


class AIGenerateQuestionRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=200)
    difficulty: str = Field(default="balanced", max_length=64)
    context: str = Field(default="", max_length=1000)


class AIEvaluateRequest(BaseModel):
    problem: str = Field(min_length=4, max_length=2000)
    learner_answer: str = Field(min_length=1, max_length=4000)
    topic: str = Field(default="", max_length=200)


class AIRecommendRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=200)
    current_progress: str = Field(default="", max_length=2000)
    goal: str = Field(default="", max_length=1000)


class AIConversationRequest(BaseModel):
    mode: AIMode = "concept_explainer"
    message: str = Field(min_length=1, max_length=4000)
    topic: str = Field(default="", max_length=200)


class AIUsageInfo(BaseModel):
    prompt_tokens: int = 0
    response_tokens: int = 0
    total_tokens: int = 0


class AIResponse(BaseModel):
    mode: AIMode
    model: str
    content: str
    usage: AIUsageInfo
