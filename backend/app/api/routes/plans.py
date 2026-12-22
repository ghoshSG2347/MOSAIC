from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_same_origin
from app.db.session import get_db
from app.models.models import User
from app.services.auth_service import utc_now

router = APIRouter(prefix="/api/plans", tags=["plans"])


class PlanDefinition(BaseModel):
    id: str
    name: str
    tagline: str
    features: list[str]
    selectable: bool
    paymentsComingSoon: bool
    priceLabel: str | None = None


PLAN_DEFINITIONS: list[PlanDefinition] = [
    PlanDefinition(
        id="free",
        name="Free",
        tagline="Personal learning foundation with PostgreSQL-backed identity.",
        features=[
            "Basic learning access",
            "Limited daily AI usage",
            "Personal learning progress",
        ],
        selectable=True,
        paymentsComingSoon=False,
        priceLabel=None,
    ),
    PlanDefinition(
        id="plus",
        name="Plus",
        tagline="Extended AI usage and deeper learning activities.",
        features=[
            "Higher AI usage allowance",
            "Extended learning capabilities",
            "More learning activities",
        ],
        selectable=False,
        paymentsComingSoon=True,
        priceLabel=None,
    ),
    PlanDefinition(
        id="team",
        name="Team",
        tagline="Group-oriented learning and shared experiences.",
        features=[
            "Group-oriented learning",
            "Team management",
            "Shared learning experiences",
        ],
        selectable=False,
        paymentsComingSoon=True,
        priceLabel=None,
    ),
]


class SelectPlanRequest(BaseModel):
    plan: str


class SelectPlanResponse(BaseModel):
    plan: str
    message: str


class DismissPlanModalResponse(BaseModel):
    dismissed: bool


@router.get("", response_model=list[PlanDefinition])
def list_plans() -> list[PlanDefinition]:
    return PLAN_DEFINITIONS


@router.post(
    "/dismiss",
    response_model=DismissPlanModalResponse,
    dependencies=[Depends(require_same_origin)],
)
def dismiss_plan_modal(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DismissPlanModalResponse:
    if current_user.plan_modal_dismissed_at is None:
        current_user.plan_modal_dismissed_at = utc_now()
        db.commit()
    return DismissPlanModalResponse(dismissed=True)


@router.post(
    "/select",
    response_model=SelectPlanResponse,
    dependencies=[Depends(require_same_origin)],
)
def select_plan(
    payload: SelectPlanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SelectPlanResponse:
    plan_id = payload.plan.strip().lower()
    if plan_id == "free":
        current_user.plan = "free"
        if current_user.plan_modal_dismissed_at is None:
            current_user.plan_modal_dismissed_at = utc_now()
        db.commit()
        return SelectPlanResponse(
            plan="free",
            message="Free plan is active for your account.",
        )
    if plan_id in ("plus", "team"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payments coming soon. Paid plans cannot be activated without verified payment.",
        )
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unknown subscription plan.",
    )
