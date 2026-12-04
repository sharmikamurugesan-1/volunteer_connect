import os
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import ApprovalStatus, User, UserRole
from apps.attendance.models import Attendance
from apps.audit.services import record_audit
from apps.events.models import Event, EventStatus
from apps.notifications.models import Announcement, AnnouncementPriority
from apps.scheduling.models import Shift, ShiftStatus
from apps.signups.models import Signup, SignupStatus
from apps.volunteers.models import Volunteer
from apps.zones.models import Zone


class Command(BaseCommand):
    help = "Seed reproducible synthetic development data for VolunteerConnect - Live Shift Planner."

    @transaction.atomic
    def handle(self, *args, **options):
        dev_password = os.environ.get("SEED_USER_PASSWORD", "DevPass!2026")

        def get_or_create_user(username, email, full_name, role, approval_status=ApprovalStatus.APPROVED, is_staff=False):
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    "username": username,
                    "full_name": full_name,
                    "role": role,
                    "approval_status": approval_status,
                    "is_staff": is_staff,
                },
            )
            if created:
                user.set_password(dev_password)
                user.save(update_fields=["password"])
            return user

        admin = get_or_create_user("admin_vikram", "admin@volunteerconnect.local", "Vikram Rao", UserRole.ADMINISTRATOR, is_staff=True)
        org1 = get_or_create_user("org_arjun", "organizer1@volunteerconnect.local", "Arjun Mehta", UserRole.ORGANIZER)
        org2 = get_or_create_user("org_meera", "organizer2@volunteerconnect.local", "Meera Iyer", UserRole.ORGANIZER)
        zl1 = get_or_create_user("zl_priya", "zonelead1@volunteerconnect.local", "Priya Sharma", UserRole.ZONE_LEAD)
        zl2 = get_or_create_user("zl_kabir", "zonelead2@volunteerconnect.local", "Kabir Menon", UserRole.ZONE_LEAD)

        volunteers = []
        vol_specs = [
            ("vol_maya", "volunteer1@volunteerconnect.local", "Maya Nair", "First Aid, Check-In Desk"),
            ("vol_rohan", "volunteer2@volunteerconnect.local", "Rohan Das", "Logistics, Crowd Flow"),
            ("vol_ananya", "volunteer3@volunteerconnect.local", "Ananya Verma", "Hydration Station, Registration"),
            ("vol_dev", "volunteer4@volunteerconnect.local", "Dev Patel", "Stage Setup, Audio Support"),
        ]
        for uname, email, fname, skills in vol_specs:
            u = get_or_create_user(uname, email, fname, UserRole.VOLUNTEER)
            vp, _ = Volunteer.objects.get_or_create(
                user=u,
                defaults={"skills_summary": skills, "availability_notes": "Weekends 07:00-18:00"},
            )
            volunteers.append(vp)

        now = timezone.now().replace(minute=0, second=0, microsecond=0)
        evt1, _ = Event.objects.get_or_create(
            title="Metro Community Food & Relief Drive",
            defaults={
                "organizer": org1,
                "description": "Multi-zone weekend community distribution and logistics coordination.",
                "location_name": "Civic Grounds Hall A",
                "start_at": now + timedelta(days=2, hours=2),
                "end_at": now + timedelta(days=2, hours=12),
                "status": EventStatus.PUBLISHED,
            },
        )
        evt2, _ = Event.objects.get_or_create(
            title="City Greenathon 10K Support",
            defaults={
                "organizer": org2,
                "description": "Hydration, route marshaling, and runner check-in shifts.",
                "location_name": "Marina Promenade",
                "start_at": now + timedelta(days=5, hours=1),
                "end_at": now + timedelta(days=5, hours=9),
                "status": EventStatus.PUBLISHED,
            },
        )
        evt3, _ = Event.objects.get_or_create(
            title="Neighborhood Digital Literacy Camp",
            defaults={
                "organizer": org1,
                "description": "Upcoming community workshop (draft planning).",
                "location_name": "Central Library Annex",
                "start_at": now + timedelta(days=10, hours=3),
                "end_at": now + timedelta(days=10, hours=10),
                "status": EventStatus.DRAFT,
            },
        )

        z1, _ = Zone.objects.get_or_create(event=evt1, name="Registration & Check-In", defaults={"zone_lead": zl1, "description": "Main entrance badge desk"})
        z2, _ = Zone.objects.get_or_create(event=evt1, name="Supply & Logistics Bay", defaults={"zone_lead": zl2, "description": "Loading dock & inventory"})
        z3, _ = Zone.objects.get_or_create(event=evt2, name="Start Line Gate", defaults={"zone_lead": zl1, "description": "Runner wave marshaling"})
        z4, _ = Zone.objects.get_or_create(event=evt2, name="Hydration Point B", defaults={"zone_lead": zl2, "description": "5K turnaround water station"})

        s1, _ = Shift.objects.get_or_create(
            event=evt1, zone=z1, title="Morning Check-In Desk",
            defaults={"start_at": evt1.start_at, "end_at": evt1.start_at + timedelta(hours=4), "capacity": 5, "status": ShiftStatus.PUBLISHED},
        )
        s2, _ = Shift.objects.get_or_create(
            event=evt1, zone=z2, title="Morning Supply Sorting",
            defaults={"start_at": evt1.start_at, "end_at": evt1.start_at + timedelta(hours=4), "capacity": 4, "status": ShiftStatus.PUBLISHED},
        )
        s3, _ = Shift.objects.get_or_create(
            event=evt1, zone=z1, title="Afternoon Check-In Desk",
            defaults={"start_at": evt1.start_at + timedelta(hours=4), "end_at": evt1.start_at + timedelta(hours=8), "capacity": 3, "status": ShiftStatus.PUBLISHED},
        )
        s4, _ = Shift.objects.get_or_create(
            event=evt2, zone=z3, title="Early Wave Marshaling",
            defaults={"start_at": evt2.start_at, "end_at": evt2.start_at + timedelta(hours=3), "capacity": 6, "status": ShiftStatus.PUBLISHED},
        )
        s5, _ = Shift.objects.get_or_create(
            event=evt2, zone=z4, title="Mid-Race Hydration Crew",
            defaults={"start_at": evt2.start_at + timedelta(hours=3), "end_at": evt2.start_at + timedelta(hours=6), "capacity": 4, "status": ShiftStatus.PUBLISHED},
        )
        s6, _ = Shift.objects.get_or_create(
            event=evt1, zone=z2, title="Closing Inventory Audit",
            defaults={"start_at": evt1.start_at + timedelta(hours=6), "end_at": evt1.start_at + timedelta(hours=9), "capacity": 2, "status": ShiftStatus.DRAFT},
        )

        # Sample initial signups
        for vp, sh in [(volunteers[0], s1), (volunteers[1], s2), (volunteers[2], s4)]:
            sgn, created = Signup.objects.get_or_create(
                volunteer=vp, shift=sh, status=SignupStatus.CONFIRMED
            )
            if created:
                Attendance.objects.get_or_create(signup=sgn)
                sh.confirmed_count = sh.signups.filter(status=SignupStatus.CONFIRMED).count()
                sh.save(update_fields=["confirmed_count", "updated_at"])

        Announcement.objects.get_or_create(
            event=evt1,
            title="Check-In Briefing 15 Minutes Prior",
            defaults={"zone": z1, "author": org1, "body": "Please report to Civic Grounds Hall A 15 minutes before shift start.", "priority": AnnouncementPriority.INFO},
        )

        record_audit(
            actor=admin,
            actor_role=admin.role,
            action="SEED_DATA_INITIALIZED",
            target_model="System",
            target_id="seed_data",
            old_state=None,
            new_state={"events": 3, "zones": 4, "shifts": 6},
            result="SUCCESS",
        )

        self.stdout.write(self.style.SUCCESS("Seeded VolunteerConnect synthetic data successfully."))
