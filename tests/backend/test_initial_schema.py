"""Offline SQLite compatibility tests. Never connect to production Turso."""
import sqlite3
import unittest
from pathlib import Path

MIGRATION = Path(__file__).resolve().parents[2] / 'db/migrations/0001_initial.sql'

class SchemaTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.db.execute('PRAGMA foreign_keys=ON')
        self.db.executescript(MIGRATION.read_text(encoding='utf-8'))
        self.db.execute(
            "INSERT INTO users(id,login,email,password_hash) "
            "VALUES ('u1','Author','private@example.org','argon2id-hash')"
        )

    def tearDown(self):
        self.db.close()

    def test_migration_version(self):
        self.assertEqual(
            self.db.execute('SELECT version FROM schema_migrations').fetchall(),
            [('0001_initial',)]
        )

    def test_login_case_insensitive_unique(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO users(id,login,email,password_hash) "
                "VALUES ('u2','author','other@example.org','hash')"
            )

    def test_email_private_unique(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO users(id,login,email,password_hash) "
                "VALUES ('u2','Other','PRIVATE@example.org','hash')"
            )
        columns = {r[1] for r in self.db.execute('PRAGMA table_info(authors)')}
        self.assertNotIn('email', columns)
        self.assertNotIn('password_hash', columns)

    def test_default_role_and_restricted_values(self):
        self.assertEqual(
            self.db.execute("SELECT role FROM users WHERE id='u1'").fetchone()[0],
            'user'
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO users(id,login,email,password_hash,role) "
                "VALUES ('u2','Other','other@example.org','hash','root')"
            )

    def test_single_superuser_in_database(self):
        self.db.execute("UPDATE users SET role='superuser' WHERE id='u1'")
        self.db.execute(
            "INSERT INTO users(id,login,email,password_hash) "
            "VALUES ('u2','Another','another@example.org','hash')"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute("UPDATE users SET role='superuser' WHERE id='u2'")

    def test_session_foreign_key_and_token_uniqueness(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO sessions(id,user_id,token_hash,expires_at) "
                "VALUES ('s0','missing','hash','2027-01-01T00:00:00Z')"
            )
        self.db.execute(
            "INSERT INTO sessions(id,user_id,token_hash,expires_at) "
            "VALUES ('s1','u1','hash','2027-01-01T00:00:00Z')"
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO sessions(id,user_id,token_hash,expires_at) "
                "VALUES ('s2','u1','hash','2027-01-01T00:00:00Z')"
            )

    def test_draft_is_private_by_default(self):
        self.db.execute(
            "INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status) "
            "VALUES ('a1','u1','Title','Test author','Body','review')"
        )
        self.assertEqual(
            self.db.execute("SELECT status,version FROM articles WHERE id='a1'").fetchone(),
            ('draft', 1)
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status) "
                "VALUES ('a2','u1','Title','Test author','Body','review','public')"
            )

    def test_article_owner_must_exist(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status) "
                "VALUES ('a1','missing','Title','Test author','Body','review')"
            )

    def test_removal_status_and_review_actor_foreign_key(self):
        self.db.execute(
            "INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status) "
            "VALUES ('a1','u1','Title','Test author','Body','own')"
        )
        self.db.execute(
            "INSERT INTO removal_requests(id,article_id,reason) "
            "VALUES ('r1','a1','Author request')"
        )
        self.assertEqual(
            self.db.execute("SELECT status FROM removal_requests WHERE id='r1'").fetchone()[0],
            'pending'
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO reviews(id,article_id,moderator_id,decision) "
                "VALUES ('v1','a1','missing','approved')"
            )

if __name__ == '__main__':
    unittest.main()
