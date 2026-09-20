"""reports duplicate_of_id grouping

Revision ID: a3c9d1e0f21f
Revises: 1fd682a51055
Create Date: 2026-09-20 12:00:00.000000

Adds a self-referential column flagging reports that describe the same
incident as a previously-submitted (lead) report. GROUPING ONLY — analytics
and hotspots keep counting every raw report.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'a3c9d1e0f21f'
down_revision: Union[str, Sequence[str], None] = '1fd682a51055'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add the duplicate linkage column and supporting index."""
    op.add_column(
        'reports',
        sa.Column(
            'duplicate_of_id',
            sa.Integer(),
            sa.ForeignKey('reports.id', ondelete='SET NULL'),
            nullable=True,
        ),
    )
    op.create_index('ix_reports_duplicate_of', 'reports', ['duplicate_of_id'])


def downgrade() -> None:
    """Drop the duplicate linkage column and its index."""
    op.drop_index('ix_reports_duplicate_of', table_name='reports')
    op.drop_column('reports', 'duplicate_of_id')