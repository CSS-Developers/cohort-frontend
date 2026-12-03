# Local integration setup for the Cohort Learn backend (dev database only).
# Run from the backend repo: docker compose exec -T api python manage.py shell < path/to/backend-dev-setup.py
# Turns on the feature flags the learner app uses and publishes a small fictional track with a
# cohort, so the frontend has something to read. Safe to run twice.
import datetime as dt

from django.utils import timezone
from waffle.models import Flag, Switch

from apps.learning.models import Cohort, Level, Module, Track, Unit, UnitVersion

FLAGS = [
    "learning_catalogue",
    "learning_enrollment",
    "learning_lessons",
    "learning_progress",
    "learning_projects",
    "learning_project_reviews",
]
SWITCHES = [
    "gamification_xp",
    "gamification_streaks",
    "gamification_badges",
    "gamification_leaderboards",
    "gamification_kobi",
    "certificates",
    "portfolios",
    "community",
]
for name in FLAGS:
    Flag.objects.update_or_create(name=name, defaults={"everyone": True})
for name in SWITCHES:
    Switch.objects.update_or_create(name=name, defaults={"active": True})

track, _ = Track.objects.get_or_create(
    slug="demo-networking",
    defaults={"name": "Demo: Networking basics", "flagship_exam_code": "DEMO-101", "status": "published"},
)
if track.status != "published":
    track.status = "published"
    track.save(update_fields=["status"])
level, _ = Level.objects.get_or_create(track=track, order=1, defaults={"name": "Foundation", "duration_weeks": 4})
module, _ = Module.objects.get_or_create(level=level, order=1, defaults={"title": "How data moves", "week_number": 1})

LESSONS = [
    ("What a port is", "A port number tells a computer which program should get the data.", "Which program gets the data", "The colour of the cable"),
    ("Common ports", "Web traffic uses port 443 with HTTPS. SSH uses port 22.", "443", "21"),
    ("Reading a connection list", "The ss -tuln command lists the ports a machine is listening on.", "ss -tuln", "ls -la"),
]
now = timezone.now()
for order, (title, text, right, wrong) in enumerate(LESSONS, start=1):
    unit, _ = Unit.objects.get_or_create(module=module, order=order, defaults={"type": "lesson", "title": title})
    if unit.current_version_id:
        continue
    content = {
        "blocks": [{"type": "heading", "text": title}, {"type": "text", "text": text}],
        "check_questions": [
            {"id": f"q{order}", "prompt": "Pick the right answer.", "options": [right, wrong], "correct_answer": [right]}
        ],
    }
    version = UnitVersion.objects.create(
        unit=unit, version=1, content=content, metadata={"title": title, "objective_codes": []}, published_at=now
    )
    unit.current_version = version
    unit.save(update_fields=["current_version"])

today = timezone.localdate()
Cohort.objects.get_or_create(
    track=track,
    name="Demo cohort",
    defaults={"start_date": today - dt.timedelta(days=7), "end_date": today + dt.timedelta(days=60)},
)
print("flags:", len(FLAGS), "switches:", len(SWITCHES), "track:", track.slug, "units:", Unit.objects.filter(module=module).count())
