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

    def add_arguments(self, parser):
        parser.add_argument(
            "--scale",
            choices=["base", "full"],
            default="base",
            help="Use 'full' to seed 100 users, 25 events, 75 shifts, and rich signups/attendance/logs.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        scale = options.get("scale", "base")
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
        org1 = get_or_create_user("org_priya", "priya@example.com", "Priya S", UserRole.ORGANIZER)
        org2 = get_or_create_user("org_arjun", "organizer1@volunteerconnect.local", "Arjun Mehta", UserRole.ORGANIZER)
        zl1 = get_or_create_user("zl_rahul", "rahul@example.com", "Rahul M", UserRole.ZONE_LEAD)
        zl2 = get_or_create_user("zl_priya", "zonelead1@volunteerconnect.local", "Priya Sharma", UserRole.ZONE_LEAD)

        volunteers = []
        vol_specs = [
            ("vol_arun", "arun@example.com", "Arun Kumar", "First Aid, Check-In Desk"),
            ("vol_kavya", "kavya@example.com", "Kavya R", "Supply Sorting, Registration"),
            ("vol_meena", "meena@example.com", "Meena K", "Inventory Audit, Zone Support"),
            ("vol_maya", "volunteer1@volunteerconnect.local", "Maya Nair", "First Aid, Check-In Desk"),
        ]
        for uname, email, fname, skills in vol_specs:
            status = ApprovalStatus.PENDING if email == "kavya@example.com" else ApprovalStatus.APPROVED
            u = get_or_create_user(uname, email, fname, UserRole.VOLUNTEER, approval_status=status)
            vp, _ = Volunteer.objects.get_or_create(
                user=u,
                defaults={"skills_summary": skills, "availability_notes": "Weekends 07:00-18:00"},
            )
            volunteers.append(vp)

        now = timezone.now().replace(minute=0, second=0, microsecond=0)
        evt1, _ = Event.objects.get_or_create(
            title="Community Cleanup",
            defaults={
                "organizer": org1,
                "description": "Multi-zone weekend community cleanup and neighborhood beautification.",
                "location_name": "North Zone",
                "start_at": now + timedelta(days=2, hours=2),
                "end_at": now + timedelta(days=2, hours=12),
                "status": EventStatus.PUBLISHED,
            },
        )
        evt2, _ = Event.objects.get_or_create(
            title="Food Distribution",
            defaults={
                "organizer": org2,
                "description": "Supply sorting, inventory audit, and community food parcel distribution.",
                "location_name": "Central Zone",
                "start_at": now + timedelta(days=4, hours=1),
                "end_at": now + timedelta(days=4, hours=9),
                "status": EventStatus.PUBLISHED,
            },
        )
        evt3, _ = Event.objects.get_or_create(
            title="Tree Plantation",
            defaults={
                "organizer": org1,
                "description": "Early wave marshaling and green belt tree plantation drive.",
                "location_name": "South Zone",
                "start_at": now + timedelta(days=8, hours=3),
                "end_at": now + timedelta(days=8, hours=10),
                "status": EventStatus.PUBLISHED,
            },
        )

        z1, _ = Zone.objects.get_or_create(event=evt1, name="North Zone", defaults={"zone_lead": zl1, "description": "Main check-in and cleanup sector"})
        z2, _ = Zone.objects.get_or_create(event=evt2, name="Central Zone", defaults={"zone_lead": zl2, "description": "Supply & inventory hub"})
        z3, _ = Zone.objects.get_or_create(event=evt3, name="South Zone", defaults={"zone_lead": zl1, "description": "Plantation & marshaling sector"})
        z4, _ = Zone.objects.get_or_create(event=evt2, name="West Zone", defaults={"zone_lead": zl2, "description": "Secondary distribution point"})

        s1, _ = Shift.objects.get_or_create(
            event=evt1, zone=z1, title="Morning Check-in Desk",
            defaults={"start_at": evt1.start_at, "end_at": evt1.start_at + timedelta(hours=2), "capacity": 5, "status": ShiftStatus.PUBLISHED},
        )
        s2, _ = Shift.objects.get_or_create(
            event=evt2, zone=z2, title="Morning Supply Sorting",
            defaults={"start_at": evt2.start_at, "end_at": evt2.start_at + timedelta(hours=2), "capacity": 4, "status": ShiftStatus.PUBLISHED},
        )
        s3, _ = Shift.objects.get_or_create(
            event=evt1, zone=z1, title="Afternoon Check-in Desk",
            defaults={"start_at": evt1.start_at + timedelta(hours=4), "end_at": evt1.start_at + timedelta(hours=6), "capacity": 3, "status": ShiftStatus.PUBLISHED},
        )
        s4, _ = Shift.objects.get_or_create(
            event=evt3, zone=z3, title="Early Wave Marshalling",
            defaults={"start_at": evt3.start_at, "end_at": evt3.start_at + timedelta(hours=2), "capacity": 6, "status": ShiftStatus.PUBLISHED},
        )
        s5, _ = Shift.objects.get_or_create(
            event=evt2, zone=z4, title="Mid-Day Distribution Crew",
            defaults={"start_at": evt2.start_at + timedelta(hours=3), "end_at": evt2.start_at + timedelta(hours=5), "capacity": 4, "status": ShiftStatus.PUBLISHED},
        )
        s6, _ = Shift.objects.get_or_create(
            event=evt2, zone=z2, title="Closing Inventory Audit",
            defaults={"start_at": evt2.start_at + timedelta(hours=6), "end_at": evt2.start_at + timedelta(hours=8), "capacity": 2, "status": ShiftStatus.PUBLISHED},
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

        for action_name, model_name, res in [
            ("New user registered", "User", "ALLOWED"),
            ("Assignment rejected", "Signup", "REJECTED"),
            ("Volunteer signup approved", "Signup", "ALLOWED"),
            ("Shift capacity updated", "Shift", "ALLOWED"),
        ]:
            record_audit(
                actor=admin,
                actor_role=admin.role,
                action=action_name,
                target_model=model_name,
                target_id="seed_data",
                old_state=None,
                new_state={"events": 3, "zones": 4, "shifts": 6},
                result=res,
            )

        if scale == "full":
            self._seed_full_scale(get_or_create_user, admin, now)

        self.stdout.write(self.style.SUCCESS(f"Seeded VolunteerConnect ({scale}) synthetic data successfully."))

    def _seed_full_scale(self, get_or_create_user, admin, now):
        from apps.attendance.models import AttendanceStatus
        from apps.notifications.models import Notification

        # Exact target: 248 users -> 200 Volunteers (81%), 25 Organizers (10%), 18 Zone Leads (7%), 5 Administrators (2%)
        for i in range(2, 6):
            get_or_create_user(f"admin_demo_{i}", f"admin{i}@volunteerconnect.local", f"Admin {i}", UserRole.ADMINISTRATOR, is_staff=True)

        organizers = [
            get_or_create_user(f"org_demo_{i}", f"organizer{i}@volunteerconnect.local", f"Organizer {i}", UserRole.ORGANIZER)
            for i in range(3, 26)
        ]
        zone_leads = [
            get_or_create_user(f"zl_demo_{i}", f"zonelead{i}@volunteerconnect.local", f"Zone Lead {i}", UserRole.ZONE_LEAD)
            for i in range(3, 19)
        ]
        extra_vols = []
        for i in range(5, 201):
            u = get_or_create_user(f"vol_demo_{i}", f"volunteer{i}@volunteerconnect.local", f"Volunteer {i}", UserRole.VOLUNTEER)
            vp, _ = Volunteer.objects.get_or_create(
                user=u,
                defaults={"skills_summary": "Event Support, Logistics", "availability_notes": "Weekends"},
            )
            extra_vols.append(vp)

        # Ensure 18 total events (3 base + 15 additional)
        zone_names = ["North Zone", "South Zone", "East Zone", "West Zone", "Central Zone"]
        for idx in range(4, 19):
            org = organizers[idx % len(organizers)]
            zl = zone_leads[idx % len(zone_leads)]
            start_at = now + timedelta(days=(idx % 20) + 1, hours=(idx % 5) + 1)
            evt, _ = Event.objects.get_or_create(
                title=f"Community Initiative #{idx}: {zone_names[idx % len(zone_names)]}",
                defaults={
                    "organizer": org,
                    "description": f"Scheduled regional volunteer drive #{idx} with multi-shift coordination.",
                    "location_name": zone_names[idx % len(zone_names)],
                    "start_at": start_at,
                    "end_at": start_at + timedelta(hours=10),
                    "status": EventStatus.PUBLISHED,
                },
            )
            Zone.objects.get_or_create(
                event=evt,
                name=zone_names[idx % len(zone_names)],
                defaults={"zone_lead": zl, "description": "Primary operational zone"},
            )

        # Ensure 12 total active shifts (6 base + 6 additional)
        all_zones = list(Zone.objects.select_related("event").all().order_by("created_at"))
        for s_idx in range(7, 13):
            z = all_zones[s_idx % len(all_zones)]
            evt = z.event
            s_start = evt.start_at + timedelta(hours=(s_idx % 4) * 2)
            Shift.objects.get_or_create(
                event=evt,
                zone=z,
                title=f"Support Wave {s_idx} Operations",
                defaults={
                    "start_at": s_start,
                    "end_at": s_start + timedelta(hours=2),
                    "capacity": 8,
                    "status": ShiftStatus.PUBLISHED,
                },
            )

        # Fill shifts realistically (~76% fill rate) without exceeding capacity or overlapping
        all_shifts = list(Shift.objects.all().order_by("shift_code"))
        vol_idx = 0
        for sh in all_shifts:
            target = sh.capacity if sh.title == "Morning Supply Sorting" else (
                0 if sh.title == "Closing Inventory Audit" else max(1, round(sh.capacity * 0.76))
            )
            while sh.confirmed_count < target and vol_idx < len(extra_vols):
                vp = extra_vols[vol_idx]
                vol_idx += 1
                sgn, created = Signup.objects.get_or_create(
                    volunteer=vp,
                    shift=sh,
                    defaults={"status": SignupStatus.CONFIRMED},
                )
                if created:
                    att_status = AttendanceStatus.CHECKED_IN if vol_idx % 2 == 0 else AttendanceStatus.EXPECTED
                    Attendance.objects.get_or_create(signup=sgn, defaults={"status": att_status})
                    sh.confirmed_count = sh.signups.filter(status=SignupStatus.CONFIRMED).count()
                    sh.save(update_fields=["confirmed_count", "updated_at"])

            Notification.objects.get_or_create(
                recipient=admin,
                title=f"Shift {sh.shift_code} ready",
                defaults={"message": f"{sh.title} initialized with {sh.confirmed_count}/{sh.capacity} volunteers."},
            )

        record_audit(
            actor=admin,
            actor_role=admin.role,
            action="FULL_DEMO_DATASET_SEEDED",
            target_model="System",
            target_id="seed_data_full",
            old_state=None,
            new_state={"users": User.objects.count(), "events": Event.objects.count(), "shifts": Shift.objects.count()},
            result="ALLOWED",
        )
