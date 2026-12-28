-- YAMS database schema. Running this file deletes all existing data.
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS settings, matches, company_departments, company_sectors, companies,
                     student_sectors, students, sectors, departments, users;
SET FOREIGN_KEY_CHECKS = 1;

-- Everyone who can log in. Role-specific data lives in students / companies.
CREATE TABLE users (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  email        VARCHAR(150) NOT NULL UNIQUE,
  passwordHash CHAR(60)     NOT NULL,
  role         ENUM('admin', 'student', 'company') NOT NULL,
  fullName     VARCHAR(120) NULL COMMENT 'admin or company representative; students use students.firstName/lastName',
  createdAt    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE departments (
  id   INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(10)  NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE sectors (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NULL
);

CREATE TABLE students (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  userId            INT         NOT NULL UNIQUE,
  studentNumber     CHAR(8)     NOT NULL UNIQUE,
  firstName         VARCHAR(60) NOT NULL,
  lastName          VARCHAR(60) NOT NULL,
  departmentId      INT         NOT NULL,
  cgpa              DECIMAL(3, 2) NULL,
  interviewLanguage ENUM('Turkish', 'English', 'Both') NULL,
  cvFileName        VARCHAR(60)  NULL COMMENT 'random name on disk',
  cvOriginalName    VARCHAR(255) NULL COMMENT 'name of the file the student uploaded',
  cvUploadedAt      DATETIME     NULL,
  evaluationScore   DECIMAL(5, 2) NULL,
  evaluationNote    VARCHAR(500) NULL,
  evaluatedAt       DATETIME     NULL,
  FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE,
  FOREIGN KEY (departmentId) REFERENCES departments (id),
  CHECK (cgpa BETWEEN 0 AND 4),
  CHECK (evaluationScore BETWEEN 0 AND 100)
);

-- Sectors chosen by a student (at most five, checked by the application).
CREATE TABLE student_sectors (
  studentId INT NOT NULL,
  sectorId  INT NOT NULL,
  PRIMARY KEY (studentId, sectorId),
  FOREIGN KEY (studentId) REFERENCES students (id) ON DELETE CASCADE,
  FOREIGN KEY (sectorId) REFERENCES sectors (id)
);

CREATE TABLE companies (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  userId            INT          NOT NULL UNIQUE COMMENT 'account of the representative',
  name              VARCHAR(120) NOT NULL UNIQUE,
  website           VARCHAR(200) NULL,
  description       TEXT         NULL,
  interviewLanguage ENUM('Turkish', 'English', 'Both') NOT NULL DEFAULT 'Both',
  quota             INT          NOT NULL DEFAULT 0,
  minCgpa           DECIMAL(3, 2) NULL,
  FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE,
  CHECK (quota >= 0),
  CHECK (minCgpa BETWEEN 0 AND 4)
);

CREATE TABLE company_sectors (
  companyId INT NOT NULL,
  sectorId  INT NOT NULL,
  PRIMARY KEY (companyId, sectorId),
  FOREIGN KEY (companyId) REFERENCES companies (id) ON DELETE CASCADE,
  FOREIGN KEY (sectorId) REFERENCES sectors (id)
);

CREATE TABLE company_departments (
  companyId    INT NOT NULL,
  departmentId INT NOT NULL,
  PRIMARY KEY (companyId, departmentId),
  FOREIGN KEY (companyId) REFERENCES companies (id) ON DELETE CASCADE,
  FOREIGN KEY (departmentId) REFERENCES departments (id)
);

-- One row = one interview. A student can have interviews with several companies.
CREATE TABLE matches (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  studentId INT NOT NULL,
  companyId INT NOT NULL,
  source    ENUM('auto', 'manual') NOT NULL DEFAULT 'auto',
  createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (studentId, companyId),
  FOREIGN KEY (studentId) REFERENCES students (id) ON DELETE CASCADE,
  FOREIGN KEY (companyId) REFERENCES companies (id) ON DELETE CASCADE
);

-- Program-wide settings (deadline, matching status, interviews per student).
CREATE TABLE settings (
  name  VARCHAR(50)  PRIMARY KEY,
  value VARCHAR(255) NOT NULL
);
