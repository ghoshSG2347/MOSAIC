"""expand_learning_spaces_and_activity

Revision ID: d9e3f1a7c403
Revises: c4d8f2a1b602
Create Date: 2026-12-23 01:36:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'd9e3f1a7c403'
down_revision: Union[str, None] = 'c4d8f2a1b602'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'user_preferences',
        sa.Column('reminder_cadence', sa.String(length=32), server_default='daily', nullable=False),
    )

    op.add_column(
        'learning_spaces',
        sa.Column('explanation_style', sa.String(length=32), server_default='intuition-first', nullable=False),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('experiment_kind', sa.String(length=32), server_default='api-lab', nullable=False),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('overview_note', sa.Text(), server_default='', nullable=False),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('concepts', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('challenges', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('assessments', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('demonstrated_skills', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('uncertain_areas', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('completed_assessment_ids', postgresql.JSONB(astext_type=sa.Text()), server_default='{}', nullable=False),
    )
    op.add_column(
        'learning_spaces',
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.create_index('ix_learning_spaces_user_updated', 'learning_spaces', ['user_id', 'updated_at'], unique=False)

    op.create_table(
        'challenge_attempts',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('space_id', sa.UUID(), nullable=False),
        sa.Column('challenge_id', sa.String(length=128), nullable=False),
        sa.Column('response', sa.Text(), nullable=False),
        sa.Column('feedback', sa.Text(), nullable=False),
        sa.Column('hint_used_count', sa.Integer(), server_default='0', nullable=False),
        sa.Column('outcome', sa.String(length=32), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['space_id'], ['learning_spaces.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_challenge_attempts_user_id', 'challenge_attempts', ['user_id'], unique=False)
    op.create_index('ix_challenge_attempts_space_id', 'challenge_attempts', ['space_id'], unique=False)

    op.create_table(
        'assessment_responses',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('space_id', sa.UUID(), nullable=False),
        sa.Column('question_id', sa.String(length=128), nullable=False),
        sa.Column('selected_option_id', sa.String(length=128), nullable=False),
        sa.Column('is_correct', sa.Boolean(), server_default='false', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['space_id'], ['learning_spaces.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id', 'space_id', 'question_id', name='uq_assessment_user_space_q'),
    )
    op.create_index('ix_assessment_responses_user_id', 'assessment_responses', ['user_id'], unique=False)
    op.create_index('ix_assessment_responses_space_id', 'assessment_responses', ['space_id'], unique=False)

    op.create_table(
        'activity_entries',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('user_id', sa.UUID(), nullable=False),
        sa.Column('space_id', sa.UUID(), nullable=True),
        sa.Column('space_title', sa.String(length=200), nullable=False),
        sa.Column('action', sa.String(length=120), nullable=False),
        sa.Column('detail', sa.Text(), nullable=False),
        sa.Column('kind', sa.String(length=32), server_default='system', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['space_id'], ['learning_spaces.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_activity_entries_user_created', 'activity_entries', ['user_id', 'created_at'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_activity_entries_user_created', table_name='activity_entries')
    op.drop_table('activity_entries')
    op.drop_index('ix_assessment_responses_space_id', table_name='assessment_responses')
    op.drop_index('ix_assessment_responses_user_id', table_name='assessment_responses')
    op.drop_table('assessment_responses')
    op.drop_index('ix_challenge_attempts_space_id', table_name='challenge_attempts')
    op.drop_index('ix_challenge_attempts_user_id', table_name='challenge_attempts')
    op.drop_table('challenge_attempts')
    op.drop_index('ix_learning_spaces_user_updated', table_name='learning_spaces')
    op.drop_column('learning_spaces', 'created_at')
    op.drop_column('learning_spaces', 'completed_assessment_ids')
    op.drop_column('learning_spaces', 'uncertain_areas')
    op.drop_column('learning_spaces', 'demonstrated_skills')
    op.drop_column('learning_spaces', 'assessments')
    op.drop_column('learning_spaces', 'challenges')
    op.drop_column('learning_spaces', 'concepts')
    op.drop_column('learning_spaces', 'overview_note')
    op.drop_column('learning_spaces', 'experiment_kind')
    op.drop_column('learning_spaces', 'explanation_style')
    op.drop_column('user_preferences', 'reminder_cadence')
