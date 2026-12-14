import os
import io
import json
import urllib.parse
from flask import Flask, redirect, url_for, session, request, jsonify, send_file
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from requests_oauthlib import OAuth2Session
from dotenv import load_dotenv
from werkzeug.utils import secure_filename

load_dotenv()

app = Flask(__name__)

app.secret_key = os.environ.get("FLASK_SECRET_KEY", "tjstar_local_dev_secret_key_string")

app.config.update(
    SESSION_COOKIE_SAMESITE='Lax',
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SECURE=False
)

UPLOAD_FOLDER = os.path.join(app.root_path, 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///tjstar.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)

CORS(app, supports_credentials=True, origins=["http://localhost:3000"])

CLIENT_ID = os.environ.get("ION_CLIENT_ID")
CLIENT_SECRET = os.environ.get("ION_CLIENT_SECRET")
REDIRECT_URI = os.environ.get("ION_REDIRECT_URI")

AUTHORIZATION_BASE_URL = "https://ion.tjhsst.edu/oauth/authorize/"
TOKEN_URL = "https://ion.tjhsst.edu/oauth/token/"
PROFILE_URL = "https://ion.tjhsst.edu/api/profile"

os.environ['OAUTHLIB_INSECURE_TRANSPORT'] = '1'

# List of usernames granted administrator access regardless of student status
ADMIN_USERS = {'2027ssaladi'}

def is_admin(user_session):
    if not user_session:
        return False
    return not user_session.get('is_student', True) or user_session.get('ion_username') in ADMIN_USERS


class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    ion_username = db.Column(db.String(80), unique=True, nullable=False)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    is_student = db.Column(db.Boolean, default=True)
    projects = db.relationship('Project', backref='author_user', lazy=True)

class Project(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), nullable=False)
    authors = db.Column(db.String(255), nullable=False)
    lab = db.Column(db.String(120), nullable=False)
    lab_director = db.Column(db.String(120), nullable=True)
    external_mentor_name = db.Column(db.String(120), nullable=True)
    is_cross_listed = db.Column(db.Boolean, default=False)
    cross_lab = db.Column(db.String(120), nullable=True)
    cross_lab_director = db.Column(db.String(120), nullable=True)
    cross_external_mentor_name = db.Column(db.String(120), nullable=True)
    collaborating_members = db.Column(db.Text, nullable=True)
    format = db.Column(db.String(120), nullable=False)
    food = db.Column(db.String(120), nullable=False)
    abstract = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(50), default='Pending Review')
    artifact_path = db.Column(db.String(255), nullable=True)
    review_note = db.Column(db.Text, nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)

    def to_dict(self):
        collab_members = []
        if self.collaborating_members:
            try:
                collab_members = json.loads(self.collaborating_members)
            except Exception:
                collab_members = []

        return {
            "id": self.id,
            "display_id": f"PRJ-{self.id + 100}",
            "title": self.title,
            "authors": self.authors,
            "lab": self.lab,
            "lab_director": self.lab_director,
            "external_mentor_name": self.external_mentor_name,
            "is_cross_listed": bool(self.is_cross_listed),
            "cross_lab": self.cross_lab,
            "cross_lab_director": self.cross_lab_director,
            "cross_external_mentor_name": self.cross_external_mentor_name,
            "collaborating_members": collab_members,
            "format": self.format,
            "food": self.food,
            "abstract": self.abstract,
            "status": self.status,
            "artifact_path": self.artifact_path,
            "review_note": self.review_note
        }


@app.route("/api/auth/login")
def login():
    # Local-only shortcut: with DEV_LOGIN=1 and no Ion credentials, sign in as a fake admin.
    if os.environ.get("DEV_LOGIN") == "1" and not CLIENT_ID:
        user = User.query.filter_by(ion_username="devuser").first()
        if not user:
            user = User(ion_username="devuser", full_name="Dev User", email="devuser@example.com", is_student=False)
            db.session.add(user)
            db.session.commit()
        session['user_id'] = user.id
        session['user'] = {'ion_username': user.ion_username, 'email': user.email, 'full_name': user.full_name,
                           'picture': "", 'is_student': False, 'is_admin': True}
        return redirect("http://localhost:3000/")
    ion = OAuth2Session(CLIENT_ID, redirect_uri=REDIRECT_URI, scope=["read"])
    authorization_url, state = ion.authorization_url(AUTHORIZATION_BASE_URL)
    session['oauth_state'] = state
    return redirect(authorization_url)

@app.route("/api/auth/callback")
def callback():
    ion = OAuth2Session(CLIENT_ID, state=session.get('oauth_state'), redirect_uri=REDIRECT_URI)
    token = ion.fetch_token(TOKEN_URL, client_secret=CLIENT_SECRET, authorization_response=request.url)
    
    profile_response = ion.get(PROFILE_URL)
    profile_data = profile_response.json()
    
    ion_username = profile_data.get('ion_username')
    
    user = User.query.filter_by(ion_username=ion_username).first()
    if not user:
        user = User(
            ion_username=ion_username,
            full_name=profile_data.get('display_name'),
            email=profile_data.get('tj_email'),
            is_student=profile_data.get('is_student', True)
        )
        db.session.add(user)
        db.session.commit()

    session['user_id'] = user.id
    session['user'] = {
        'ion_username': user.ion_username,
        'email': user.email,
        'full_name': user.full_name,
        'picture': "http://localhost:8000/api/picture",
        'is_student': user.is_student,
        'is_admin': is_admin({'ion_username': user.ion_username, 'is_student': user.is_student})
    }
    session['raw_picture_url'] = profile_data.get('picture')
    session['oauth_token'] = token
    
    return redirect("http://localhost:3000/")

@app.route("/api/me")
def get_profile():
    user = session.get('user')
    if user:
        profile = dict(user)
        profile['is_admin'] = is_admin(user)
        return jsonify(profile)
    return jsonify({"error": "Unauthorized"}), 401

@app.route("/api/picture")
def get_profile_picture():
    if 'oauth_token' not in session or 'raw_picture_url' not in session:
        return jsonify({"error": "Unauthorized"}), 401
        
    ion = OAuth2Session(CLIENT_ID, token=session['oauth_token'])
    try:
        image_response = ion.get(session['raw_picture_url'])
        if image_response.status_code == 200:
            return send_file(
                io.BytesIO(image_response.content),
                mimetype=image_response.headers.get('Content-Type', 'image/jpeg')
            )
        return jsonify({"error": "Failed to resolve downstream avatar"}), image_response.status_code
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/project/me", methods=["GET"])
def get_my_project():
    if 'user_id' not in session:
        return jsonify({"error": "Unauthorized"}), 401
        
    project = Project.query.filter_by(user_id=session['user_id']).first()
    if project:
        return jsonify(project.to_dict())
    return jsonify({"message": "No active projects found"}), 404
    
@app.route("/api/submit", methods=["POST"])
def submit_project():
    if 'user_id' not in session:
        return jsonify({"error": "Unauthorized"}), 401
        
    title = request.form.get('title', '').strip()
    authors = request.form.get('authors', '').strip()
    lab = request.form.get('lab', '').strip()
    lab_director = request.form.get('lab_director', '').strip()
    external_mentor_name = request.form.get('external_mentor_name', '').strip()
    is_cross_listed = request.form.get('is_cross_listed', 'false').lower() in ['true', '1', 'yes']
    cross_lab = request.form.get('cross_lab', '').strip()
    cross_lab_director = request.form.get('cross_lab_director', '').strip()
    cross_external_mentor_name = request.form.get('cross_external_mentor_name', '').strip()
    collaborating_members_raw = request.form.get('collaborating_members', '').strip()
    format = request.form.get('format', '').strip()
    food = request.form.get('food', '').strip()
    abstract = request.form.get('abstract', '').strip()
    status = request.form.get('status', 'Pending Review')
    
    members_list = []
    if collaborating_members_raw:
        try:
            members_list = json.loads(collaborating_members_raw)
        except Exception:
            members_list = []

    if is_cross_listed and len(members_list) > 4:
        return jsonify({"error": "Teams can consist of up to 4 people. Collaborating members cannot exceed 4."}), 400

    if status == 'Pending Review':
        if not title or not authors or not abstract or not lab or lab == 'Select a lab...':
            return jsonify({"error": "Missing mandatory field records for final submission approval."}), 400
        if not lab_director or lab_director == 'Select lab director...':
            return jsonify({"error": "Please select a Lab Director before final submission."}), 400
        if lab_director == 'External Mentor' and not external_mentor_name:
            return jsonify({"error": "Please provide your external mentor name and affiliation."}), 400
        if is_cross_listed:
            if members_list:
                for idx, m in enumerate(members_list):
                    m_lab = m.get('lab', '').strip()
                    m_director = m.get('labDirector', '').strip()
                    m_ext = m.get('externalMentorName', '').strip()
                    if not m_lab or m_lab == 'Select collaborating lab...':
                        return jsonify({"error": f"Please select a collaborating lab for Member #{idx + 1}."}), 400
                    if not m_director or m_director == 'Select collaborating director...':
                        return jsonify({"error": f"Please select a collaborating lab director for Member #{idx + 1}."}), 400
                    if m_director == 'External Mentor' and not m_ext:
                        return jsonify({"error": f"Please provide the collaborating external mentor name for Member #{idx + 1}."}), 400
            else:
                if not cross_lab or cross_lab == 'Select collaborating lab...':
                    return jsonify({"error": "Please specify the collaborating lab for cross-listed projects."}), 400
                if not cross_lab_director or cross_lab_director == 'Select lab director...':
                    return jsonify({"error": "Please specify the collaborating lab director."}), 400
                if cross_lab_director == 'External Mentor' and not cross_external_mentor_name:
                    return jsonify({"error": "Please provide the collaborating external mentor name."}), 400
            
    uploaded_file = request.files.get('file')
    project = Project.query.filter_by(user_id=session['user_id']).first()
    
    saved_filename = project.artifact_path if project else None
    if uploaded_file and uploaded_file.filename != '':
        filename = secure_filename(uploaded_file.filename)
        saved_filename = f"user_{session['user_id']}_{filename}"
        file_dest_path = os.path.join(app.config['UPLOAD_FOLDER'], saved_filename)
        uploaded_file.save(file_dest_path)

    resolved_cross_lab = cross_lab
    resolved_cross_director = cross_lab_director
    resolved_cross_ext = cross_external_mentor_name
    if is_cross_listed and members_list:
        resolved_cross_lab = members_list[0].get('lab', '')
        resolved_cross_director = members_list[0].get('labDirector', '')
        resolved_cross_ext = members_list[0].get('externalMentorName', '')
        
    try:
        if project:
            project.title = title
            project.authors = authors
            project.lab = lab
            project.lab_director = lab_director
            project.external_mentor_name = external_mentor_name
            project.is_cross_listed = is_cross_listed
            project.cross_lab = resolved_cross_lab if is_cross_listed else ''
            project.cross_lab_director = resolved_cross_director if is_cross_listed else ''
            project.cross_external_mentor_name = resolved_cross_ext if is_cross_listed else ''
            project.collaborating_members = collaborating_members_raw if is_cross_listed else ''
            project.format = format
            project.food = food
            project.abstract = abstract
            project.status = status
            if saved_filename:
                project.artifact_path = saved_filename
        else:
            project = Project(
                title=title,
                authors=authors,
                lab=lab,
                lab_director=lab_director,
                external_mentor_name=external_mentor_name,
                is_cross_listed=is_cross_listed,
                cross_lab=resolved_cross_lab if is_cross_listed else '',
                cross_lab_director=resolved_cross_director if is_cross_listed else '',
                cross_external_mentor_name=resolved_cross_ext if is_cross_listed else '',
                collaborating_members=collaborating_members_raw if is_cross_listed else '',
                format=format,
                food=food,
                abstract=abstract,
                status=status,
                artifact_path=saved_filename,
                user_id=session['user_id']
            )
            db.session.add(project)
            
        db.session.commit()
        return jsonify({"success": True, "project_id": project.id, "status": project.status}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 400


MOCK_STUDENTS = [
    {"id": 101, "ion_username": "2025vphan", "full_name": "Victoria Phan", "grade": 12},
    {"id": 102, "ion_username": "2025emadamalla", "full_name": "Esha Madamalla", "grade": 12},
    {"id": 103, "ion_username": "2025mcarney", "full_name": "Madison Carney", "grade": 12},
    {"id": 104, "ion_username": "2025narora", "full_name": "Navya Arora", "grade": 12},
    {"id": 105, "ion_username": "2025gsprano", "full_name": "Grace Sprano", "grade": 12},
    {"id": 106, "ion_username": "2025rhicks", "full_name": "Rhesa Hicks", "grade": 12},
    {"id": 107, "ion_username": "2025jake", "full_name": "Jacqueline Ake", "grade": 12},
    {"id": 108, "ion_username": "2025dprudius", "full_name": "Diana Prudius", "grade": 12},
    {"id": 109, "ion_username": "2025npico", "full_name": "Natalia Pico", "grade": 12},
    {"id": 110, "ion_username": "2025nchowdhury", "full_name": "Norris Chowdhury", "grade": 12},
    {"id": 111, "ion_username": "2025vgunda", "full_name": "Varsha Gunda", "grade": 12},
    {"id": 112, "ion_username": "2025tanimireddy", "full_name": "Tejeswini Animireddy", "grade": 12},
    {"id": 113, "ion_username": "2025sadhikari", "full_name": "Samridi Adhikari", "grade": 12},
    {"id": 114, "ion_username": "2025glicayan", "full_name": "Gabrielle Licayan", "grade": 12},
    {"id": 115, "ion_username": "2025abheemidi", "full_name": "Anvitha Bheemidi", "grade": 12},
    {"id": 116, "ion_username": "2025jansah", "full_name": "Joycelyn Ansah", "grade": 12},
    {"id": 117, "ion_username": "2025ssenthil", "full_name": "Sahana Senthil", "grade": 12},
    {"id": 118, "ion_username": "2025abajgain", "full_name": "Aashika Bajgain", "grade": 12},
    {"id": 119, "ion_username": "2027agutheri", "full_name": "Addison Gutherie", "grade": 12},
    {"id": 120, "ion_username": "2027ssaladi", "full_name": "Shaun Saladi", "grade": 12},
    {"id": 121, "ion_username": "2028jdoe", "full_name": "John Doe (Freshman)", "grade": 9},
    {"id": 122, "ion_username": "2027asmith", "full_name": "Alice Smith (Sophomore)", "grade": 10},
    {"id": 123, "ion_username": "2026bjones", "full_name": "Bob Jones (Junior)", "grade": 11},
]


@app.route("/api/ion/students", methods=["GET"])
def get_ion_students():
    query = request.args.get("q", "").strip()
    students = []
    
    # If active OAuth token is available in session, query Ion API /search/<query>
    if 'oauth_token' in session:
        try:
            ion = OAuth2Session(CLIENT_ID, token=session['oauth_token'])
            # Ion user search endpoint: /api/search/<query>
            # If no query is provided, query for grade 12 students by default
            search_term = query if query else "grade:12"
            search_url = f"https://ion.tjhsst.edu/api/search/{urllib.parse.quote(search_term)}"
            
            resp = ion.get(search_url, timeout=4)
            if resp.status_code == 200:
                data = resp.json()
                results = []
                if isinstance(data, list):
                    results = data
                elif isinstance(data, dict):
                    results = data.get("results", data.get("users", []))
                    
                for u in results:
                    # Filter out teachers and non-seniors (only grade 12 students allowed)
                    is_student = u.get("is_student", True)
                    user_type = str(u.get("user_type", "")).lower()
                    is_teacher = u.get("is_teacher", False)
                    grade = u.get("grade")

                    # Check grade strictly equals 12
                    is_senior = False
                    if grade is not None:
                        try:
                            is_senior = (int(grade) == 12)
                        except (ValueError, TypeError):
                            is_senior = False
                    else:
                        is_senior = True

                    if is_student and not is_teacher and user_type != "teacher" and is_senior:
                        full_name = (
                            u.get("full_name") or 
                            u.get("display_name") or 
                            f"{u.get('first_name', '')} {u.get('last_name', '')}".strip()
                        )
                        username = u.get("ion_username") or u.get("username", "")
                        if full_name and username:
                            students.append({
                                "id": u.get("id"),
                                "ion_username": username,
                                "full_name": full_name,
                                "grade": 12
                            })
        except Exception as e:
            print("Ion search request note:", e)

    # If Ion API is unreachable or returned no results, use local/mock fallback
    if not students:
        # Strictly cap candidates to only seniors (grade=12)
        candidates = [s for s in MOCK_STUDENTS if s.get("grade") == 12]
        try:
            local_users = User.query.filter_by(is_student=True).all()
            for lu in local_users:
                if not any(c['ion_username'] == lu.ion_username for c in candidates):
                    candidates.append({
                        "id": lu.id,
                        "ion_username": lu.ion_username,
                        "full_name": lu.full_name,
                        "grade": 12
                    })
        except Exception:
            pass

        if query:
            q_lower = query.lower()
            students = [
                s for s in candidates 
                if q_lower in s["full_name"].lower() or q_lower in s["ion_username"].lower()
            ]
        else:
            students = candidates[:15]
            
    return jsonify({"students": students})


@app.route("/api/admin/projects", methods=["GET"])
def get_admin_projects():
    if not is_admin(session.get('user')):
        return jsonify({"error": "Forbidden: You are not an admin (Login with admin account on ion)"}), 403
        
    projects = Project.query.all()
    return jsonify([project.to_dict() for project in projects])

@app.route("/api/admin/projects/<int:project_id>/review", methods=["POST"])
def review_project(project_id):
    if not is_admin(session.get('user')):
        return jsonify({"error": "Forbidden: Administrative access required."}), 403
        
    data = request.json
    status = data.get('status')
    review_note = data.get('review_note', '')

    if status not in ['Approved', 'Denied', 'Revisions Requested']:
        return jsonify({"error": "Invalid administrative status payload configuration."}), 400

    project = Project.query.get_or_404(project_id)
    project.status = status
    project.review_note = review_note

    try:
        db.session.commit()
        return jsonify({"success": True}), 200
    except Exception as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 500

@app.route("/api/auth/logout")
def logout():
    session.clear()
    return jsonify({"success": True}), 200


with app.app_context():
    db.create_all()
    try:
        from sqlalchemy import text
        with db.engine.connect() as conn:
            existing_cols = [row[1] for row in conn.execute(text("PRAGMA table_info(project)")).fetchall()]
            cols_to_add = [
                ("lab_director", "VARCHAR(120)"),
                ("external_mentor_name", "VARCHAR(120)"),
                ("is_cross_listed", "BOOLEAN DEFAULT 0"),
                ("cross_lab", "VARCHAR(120)"),
                ("cross_lab_director", "VARCHAR(120)"),
                ("cross_external_mentor_name", "VARCHAR(120)"),
                ("collaborating_members", "TEXT")
            ]
            for col_name, col_type in cols_to_add:
                if col_name not in existing_cols:
                    conn.execute(text(f"ALTER TABLE project ADD COLUMN {col_name} {col_type}"))
            conn.commit()
    except Exception as e:
        print("Migration note:", e)

if __name__ == "__main__":
    app.run(port=8000, debug=True)