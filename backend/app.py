"""Flask application entry point for Karnataka Heritage Portal."""

import os

from flask import Flask, jsonify

from config import Config
from extensions import bcrypt, db, jwt
from flask_cors import CORS
from routes.admin import admin_bp
from routes.auth import auth_bp
from routes.culture import culture_bp
from routes.events import events_bp
from routes.health import health_bp
from routes.sites import sites_bp


def create_app(config_class=Config):
    """Create and configure the Flask application."""
    app = Flask(__name__)
    app.config.from_object(config_class)

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    os.makedirs(os.path.join(app.config["UPLOAD_FOLDER"], "sites"), exist_ok=True)
    os.makedirs(os.path.join(app.config["UPLOAD_FOLDER"], "culture"), exist_ok=True)

    CORS(app, resources={r"/api/*": {"origins": app.config["FRONTEND_ORIGIN"]}})
    db.init_app(app)
    jwt.init_app(app)
    bcrypt.init_app(app)

    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(sites_bp)
    app.register_blueprint(culture_bp)
    app.register_blueprint(events_bp)
    app.register_blueprint(admin_bp)

    @app.errorhandler(413)
    def handle_file_too_large(_error):
        """Return a clear JSON error when an upload exceeds the size limit."""
        return (
            jsonify(
                {"error": "File is too large. Maximum allowed size is 5 MB."}
            ),
            413,
        )

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
