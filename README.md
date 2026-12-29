# CampLink
### Citizen Emergency & Relief Management System

CampLink is a full-stack web application designed to streamline citizen emergency reporting, relief resource management and staff coordination.

## Features

- Citizen registration and secure login
- Guest SOS reporting
- Emergency request submission and tracking
- Separate citizen and staff portals
- Role-based access control
- Admin dashboard and user management
- Relief inventory management
- Supply requests and delivery tracking
- Volunteer and donation management
- Database viewer for learning and demonstrations
- Responsive website interface

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Java, Spring Boot |
| Database | H2 / PostgreSQL |
| Database Access | Spring Data JPA, JDBC |
| Build Tool | Maven |
| IDE | Visual Studio Code |
| Version Control | Git, GitHub |

## System Architecture

```text
Citizen / Staff
       |
       v
HTML, CSS, JavaScript
       |
       v
   REST API
       |
       v
Java Spring Boot
       |
       v
H2 / PostgreSQL Database
```

## Project Structure

```text
CampLink/
├── .vscode/
├── src/
│   ├── main/
│   │   ├── java/camp/
│   │   │   ├── Application.java
│   │   │   ├── Access.java
│   │   │   ├── Portal.java
│   │   │   ├── Operations.java
│   │   │   └── LearningController.java
│   │   └── resources/
│   │       ├── static/
│   │       ├── schema.sql
│   │       └── application.properties
│   └── test/
├── pom.xml
└── README.md
```

## Installation and Setup

### Prerequisites

- JDK 17 or 21
- Maven 3.9+
- VS Code
- Extension Pack for Java
- Git (optional for running locally)

### Run Locally

1. Clone the repository.

```bash
git clone https://github.com/MohammadDanishR/CampLink.git
cd CampLink
```

2. Open the project in VS Code.

3. Install the **Extension Pack for Java**.

4. Open **Run and Debug**.

5. Select **CampLink local learning mode**.

6. Press `F5` and enter a private practice admin password.

7. Open the website.

## 🌐 Live Website

[Open CampLink Live](https://camplink-field-lab-yhp7v.strollingbush1024.chatgpt.site/#staff)

### Staff Login

- Username: `admin`
- Password:  Set privately during local startup.

### Database

The local learning mode uses H2. No separate database installation is required.

To retain records after restarting, set the following in `src/main/resources/application-demo.properties`.

```properties
spring.datasource.url=jdbc:h2:file:./data/camplink;MODE=PostgreSQL
spring.datasource.username=sa
spring.datasource.password=
```

PostgreSQL configuration is also available through the project configuration.

### Database Viewer

## Database Viewer (Local Data Lab)

The Data Lab allows administrators to inspect database records
and understand how CampLink stores requests and accounts.

### How to Access

1. Run CampLink in VS Code using F5.
2. Open http://127.0.0.1:8080
3. Sign in through the Staff Portal as `admin`.
4. Open http://127.0.0.1:8080/learn.html
5. Select a table from the dropdown.
6. Click Refresh rows.

### Available Tables

- `account` — Registered accounts and roles
- `citizen_ticket` — Citizen emergency reports
- `citizen_profile` — Citizen profile information
- `supply_request` — Relief supply requests
- `work_log` — Staff activity history

The Data Lab is read-only and excludes passwords.

## Live Website

[Open CampLink Live](https://camplink-field-lab-yhp7v.strollingbush1024.chatgpt.site/#staff)

The live website uses a separate online database.
Administrators can view registered users through Settings.

## Example Workflow

1. A citizen creates an account.
2. The citizen submits an emergency request.
3. Staff review the request.
4. Staff assign a team and update its status.
5. The citizen checks the request progress.
6. The administrator reviews the stored records.

## Future Improvements

- Mobile application integration
- SMS and email notification integration
- Cloud deployment
- Enhanced analytics
- Production-grade monitoring

## Project Developer

**Mohammad Danish R**

Information Science and Engineering

GitHub  
https://github.com/MohammadDanishR

---

**Note:** CampLink is an educational relief coordination prototype. Use fictional data for demonstrations. The local demo does not dispatch emergency services.
