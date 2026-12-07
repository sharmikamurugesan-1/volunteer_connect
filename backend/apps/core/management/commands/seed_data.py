import os
from datetime import timedelta
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import ApprovalStatus, User, UserRole
from apps.attendance.models import Attendance, AttendanceStatus
from apps.audit.models import AuditLog
from apps.audit.services import record_audit
from apps.events.models import Event, EventStatus
from apps.notifications.models import Announcement, AnnouncementPriority, Notification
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
            help="Use 'full' to seed 120 users, 25 events, 75 shifts, 300 signups, 220 attendance, 250 notifications, 150 audit logs.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        scale = options.get("scale", "base")
        dev_password = os.environ.get("SEED_USER_PASSWORD", "DevPass!2026")

        def get_or_create_user(
            username,
            email,
            full_name,
            role,
            approval_status=ApprovalStatus.APPROVED,
            is_staff=False,
            is_active=True,
        ):
            user, created = User.objects.get_or_create(
                email=email,
                defaults={
                    "username": username,
                    "full_name": full_name,
                    "role": role,
                    "approval_status": approval_status,
                    "is_staff": is_staff,
                    "is_active": is_active,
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
            title="Community Cleanup Drive",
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
            title="Food Distribution Program",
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
            title="Tree Plantation Campaign",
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
            defaults={"zone": z1, "author": org1, "body": "Please report to North Zone 15 minutes before shift start.", "priority": AnnouncementPriority.INFO},
        )

        if AuditLog.objects.count() == 0:
            record_audit(
                actor=admin,
                actor_role=admin.role,
                action="SEED_DATA_INITIALIZED",
                target_model="System",
                target_id="seed_data",
                old_state=None,
                new_state={"events": 3, "zones": 4, "shifts": 6},
                result="ALLOWED",
            )

        if scale == "full":
            self._seed_full_scale(get_or_create_user, admin, now)

        self.stdout.write(self.style.SUCCESS(f"Seeded VolunteerConnect ({scale}) synthetic data successfully."))

    def _seed_full_scale(self, get_or_create_user, admin, now):
        # 1. Users: Target 120 -> 80 Volunteers, 15 Organizers, 15 Zone Leads, 10 Administrators
        for i in range(2, 11):
            get_or_create_user(
                f"admin_demo_{i}",
                f"admin{i}@volunteerconnect.local",
                f"Administrator {i}",
                UserRole.ADMINISTRATOR,
                is_staff=True,
            )

        organizers = list(User.objects.filter(role=UserRole.ORGANIZER))
        for i in range(len(organizers) + 1, 16):
            organizers.append(
                get_or_create_user(
                    f"org_demo_{i}",
                    f"organizer{i}@volunteerconnect.local",
                    f"Organizer {i}",
                    UserRole.ORGANIZER,
                )
            )

        zone_leads = list(User.objects.filter(role=UserRole.ZONE_LEAD))
        for i in range(len(zone_leads) + 1, 16):
            zone_leads.append(
                get_or_create_user(
                    f"zl_demo_{i}",
                    f"zonelead{i}@volunteerconnect.local",
                    f"Zone Lead {i}",
                    UserRole.ZONE_LEAD,
                )
            )

        skills_pool = [
            "First Aid, Check-In Desk",
            "Logistics, Crowd Flow",
            "Food Packing, Supply Sorting",
            "Registration Support, Coordination",
            "Medical Aid, Community Outreach",
        ]
        all_volunteers = list(Volunteer.objects.all())
        for i in range(len(all_volunteers) + 1, 81):
            ap_status = ApprovalStatus.PENDING if i % 15 == 0 else ApprovalStatus.APPROVED
            active_flag = False if i % 20 == 0 else True
            u = get_or_create_user(
                f"vol_demo_{i}",
                f"volunteer{i}@volunteerconnect.local",
                f"Volunteer Member {i}",
                UserRole.VOLUNTEER,
                approval_status=ap_status,
                is_active=active_flag,
            )
            vp, _ = Volunteer.objects.get_or_create(
                user=u,
                defaults={
                    "skills_summary": skills_pool[i % len(skills_pool)],
                    "availability_notes": "Weekends & Evenings",
                },
            )
            all_volunteers.append(vp)

        # 2. Events (25 total) & 8 Zones
        event_titles = [
            "Blood Donation Camp",
            "Beach Cleanup Initiative",
            "Community Health Awareness",
            "Educational Support Program",
            "Disaster Relief Support",
            "Senior Citizen Assistance",
            "Public Park Restoration",
            "Neighborhood Recycling Drive",
            "Youth Mentorship Workshop",
            "Winter Coat Collection",
            "Riverbank Restoration Drive",
            "Community Kitchen Marathon",
            "Digital Literacy Bootcamp",
            "Urban Garden Planting",
            "Charity Fun Run Support",
            "Local Shelter Renovation",
            "School Supply Distribution",
            "Civic Safety & First Aid Fair",
            "Accessible Transport Aid Day",
            "Public Library Book Drive",
            "Neighborhood Fire Safety Camp",
            "Zero-Waste Street Festival",
        ]
        zone_names = [
            "North Zone",
            "Central Zone",
            "South Zone",
            "West Zone",
            "East Zone",
            "Northeast Zone",
            "Northwest Zone",
            "Downtown Zone",
        ]

        created_events = list(Event.objects.all())
        for idx, title in enumerate(event_titles):
            if Event.objects.count() >= 25:
                break
            org = organizers[idx % len(organizers)]
            zl = zone_leads[idx % len(zone_leads)]
            zname = zone_names[idx % len(zone_names)]
            # Mix past, ongoing, and upcoming dates
            day_offset = -5 + idx if idx < 5 else (idx - 3)
            start_at = now + timedelta(days=day_offset, hours=2)
            ev_status = (
                EventStatus.COMPLETED
                if day_offset < -1
                else (EventStatus.DRAFT if idx >= 20 else EventStatus.PUBLISHED)
            )
            evt, _ = Event.objects.get_or_create(
                title=title,
                defaults={
                    "organizer": org,
                    "description": f"Coordinated community initiative for {title} in {zname}.",
                    "location_name": zname,
                    "start_at": start_at,
                    "end_at": start_at + timedelta(hours=9),
                    "status": ev_status,
                },
            )
            Zone.objects.get_or_create(
                event=evt,
                name=zname,
                defaults={"zone_lead": zl, "description": f"Operational hub for {zname}"},
            )
            created_events.append(evt)

        # 3. Shifts (75 total across events & zones)
        shift_templates = [
            "Morning Check-in Desk",
            "Morning Supply Sorting",
            "Afternoon Check-in Desk",
            "Early Wave Marshalling",
            "Mid-Day Distribution Crew",
            "Closing Inventory Audit",
            "Registration Support",
            "Food Packing Team",
            "Cleanup Operations",
            "Volunteer Coordination",
        ]
        all_zones = list(Zone.objects.select_related("event").all().order_by("created_at"))
        z_idx = 0
        while Shift.objects.count() < 75 and all_zones:
            z = all_zones[z_idx % len(all_zones)]
            evt = z.event
            wave_num = (z_idx // len(all_zones)) + 1
            s_title = f"{shift_templates[z_idx % len(shift_templates)]} #{wave_num}"
            s_start = evt.start_at + timedelta(hours=(z_idx % 3) * 2)
            Shift.objects.get_or_create(
                event=evt,
                zone=z,
                title=s_title,
                defaults={
                    "start_at": s_start,
                    "end_at": s_start + timedelta(hours=2),
                    "capacity": 8,
                    "status": ShiftStatus.COMPLETED if evt.status == EventStatus.COMPLETED else ShiftStatus.PUBLISHED,
                },
            )
            z_idx += 1

        # 4. Signups (target 300) & Attendance (target 220)
        all_shifts = list(Shift.objects.all().order_by("created_at"))
        signup_count = Signup.objects.count()
        for s_i, sh in enumerate(all_shifts):
            if signup_count >= 300:
                break
            for v_offset in range(6):
                if signup_count >= 300:
                    break
                vp = all_volunteers[(s_i * 5 + v_offset) % len(all_volunteers)]
                if Signup.objects.filter(volunteer=vp, shift=sh).exists():
                    continue
                if sh.confirmed_count < sh.capacity and (signup_count % 6 != 5):
                    sgn = Signup.objects.create(
                        volunteer=vp,
                        shift=sh,
                        status=SignupStatus.CONFIRMED,
                    )
                    sh.confirmed_count += 1
                    sh.save(update_fields=["confirmed_count", "updated_at"])
                else:
                    alt_status = (
                        SignupStatus.REJECTED
                        if signup_count % 3 == 0
                        else (SignupStatus.CANCELLED if signup_count % 3 == 1 else SignupStatus.WITHDRAWN)
                    )
                    Signup.objects.create(volunteer=vp, shift=sh, status=alt_status)
                signup_count += 1

        # Attendance up to 220 on confirmed signups
        att_count = Attendance.objects.count()
        confirmed_signups = Signup.objects.filter(status=SignupStatus.CONFIRMED).select_related("shift")
        for idx, sgn in enumerate(confirmed_signups):
            if att_count >= 220:
                break
            if hasattr(sgn, "attendance"):
                continue
            if idx % 10 == 0:
                att_status = AttendanceStatus.NO_SHOW
                ci, co = None, None
            elif idx % 4 == 0:
                att_status = AttendanceStatus.COMPLETED
                ci = sgn.shift.start_at
                co = sgn.shift.end_at
            elif idx % 2 == 0:
                att_status = AttendanceStatus.CHECKED_IN
                ci = sgn.shift.start_at + timedelta(minutes=5)
                co = None
            else:
                att_status = AttendanceStatus.EXPECTED
                ci, co = None, None

            Attendance.objects.create(
                signup=sgn,
                status=att_status,
                checked_in_at=ci,
                checked_out_at=co,
                notes="Verified shift record",
            )
            att_count += 1

        # 5. Notifications (target 250)
        notif_templates = [
            ("Signup Approved", "Your volunteer shift signup has been confirmed."),
            ("New Event Available", "A new community volunteer event is open for registration."),
            ("Shift Reminder", "Your upcoming shift starts tomorrow. Please arrive 15 minutes early."),
            ("Attendance Recorded", "Your shift attendance check-in was recorded."),
            ("Schedule Update", "An event zone schedule has been updated by the coordinator."),
        ]
        all_users = list(User.objects.all())
        notif_count = Notification.objects.count()
        n_idx = 0
        while notif_count < 250 and all_users:
            u = all_users[n_idx % len(all_users)]
            t_title, t_msg = notif_templates[n_idx % len(notif_templates)]
            Notification.objects.create(
                recipient=u,
                category="SYSTEM",
                title=f"{t_title} #{n_idx + 1}",
                message=t_msg,
                is_read=(n_idx % 3 == 0),
            )
            notif_count += 1
            n_idx += 1

        # 6. Audit Logs (target 150)
        audit_templates = [
            ("New volunteer registered", "User", "ALLOWED"),
            ("Event created", "Event", "ALLOWED"),
            ("Event published", "Event", "ALLOWED"),
            ("Shift created", "Shift", "ALLOWED"),
            ("Signup approved", "Signup", "ALLOWED"),
            ("Volunteer checked in", "Attendance", "ALLOWED"),
            ("Attendance marked", "Attendance", "ALLOWED"),
            ("Zone updated", "Zone", "ALLOWED"),
            ("Assignment rejected", "Signup", "REJECTED"),
            ("Shift capacity updated", "Shift", "ALLOWED"),
        ]
        audit_count = AuditLog.objects.count()
        a_idx = 0
        while audit_count < 150 and all_users:
            actor = all_users[a_idx % len(all_users)]
            act, mod, res = audit_templates[a_idx % len(audit_templates)]
            record_audit(
                actor=actor,
                actor_role=actor.role,
                action=act,
                target_model=mod,
                target_id=f"demo-{a_idx + 1}",
                old_state=None,
                new_state={"seq": a_idx + 1},
                result=res,
            )
            audit_count += 1
            a_idx += 1
