"""Interactive CLI script to create the first admin user in the database."""

from getpass import getpass

from app import create_app
from extensions import bcrypt, db
from models.user import User
from routes.auth import is_valid_email


def main():
    """Prompt for admin details and insert an admin user into PostgreSQL."""
    print("Karnataka Heritage Portal — Create Admin User")
    print("-" * 45)

    name = input("Full name: ").strip()
    if not name or len(name) > 150:
        print("Error: Name is required and must be 150 characters or fewer.")
        return

    email = input("Email: ").strip().lower()
    if not is_valid_email(email):
        print("Error: Please enter a valid email address.")
        return

    password = getpass("Password (8+ characters): ")
    if len(password) < 8:
        print("Error: Password must be at least 8 characters long.")
        return

    confirm = getpass("Confirm password: ")
    if password != confirm:
        print("Error: Passwords do not match.")
        return

    app = create_app()
    with app.app_context():
        existing = User.query.filter(db.func.lower(User.email) == email).first()
        if existing:
            print("Error: A user with that email already exists.")
            return

        password_hash = bcrypt.generate_password_hash(password).decode("utf-8")
        admin_user = User(
            name=name,
            email=email,
            password_hash=password_hash,
            role="admin",
            is_active=True,
        )
        db.session.add(admin_user)
        db.session.commit()
        print(f"Admin user '{admin_user.name}' ({admin_user.email}) created successfully.")


if __name__ == "__main__":
    main()
