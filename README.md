# HireHub – Job & Internship Portal

A full-stack web application designed to connect students with job and internship opportunities through a simple, modern and user-friendly platform.

HireHub provides separate experiences for students and administrators, making it easier to discover opportunities and manage recruitment activities.

## 🚀 Project Overview

HireHub is a web-based Job & Internship Portal built to simplify the process of finding opportunities and managing job applications.

Students can explore available jobs, search for opportunities and manage their applications, while administrators can manage job listings and oversee applications.

## ✨ Key Features

### 👨‍🎓 Student Portal
- Student registration and login.
- Browse available jobs and internships.
- Search jobs by title or keyword.
- Filter opportunities by job type.
- View job information.
- Apply for available opportunities.
- Track submitted applications.

### 👨‍💼 Admin Portal
- Separate administrator login.
- Manage job listings.
- Add, update and remove job opportunities.
- View student applications.
- Review applications and manage their status.

### 🌐 General Features
- Modern and responsive user interface.
- User-friendly navigation.
- Account registration and authentication.
- Role-based portal experience.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend development |
| TypeScript | Type-safe frontend development |
| Vite | Frontend build tool |
| Java | Backend development |
| Spring Boot | REST API development |
| MySQL | Database management |
| Postman | API testing |
| Git & GitHub | Version control |

## 🏗️ System Architecture

```text
              HIREHUB
                 |
         React + TypeScript
                 |
        ---------------------
        |                   |
   Student Portal      Admin Portal
        |                   |
        ---------------------
                 |
          REST API Requests
                 |
          Spring Boot
             Backend
                 |
             MySQL
             Database
```

## 📸 Application Screenshots

### Homepage
![HireHub Homepage](docs/images/homepage.png)

### Student Registration
![HireHub Registration](docs/images/register.png)

> Add more screenshots of the Jobs, Applications and Admin dashboards as the project develops.

## ⚙️ Installation & Setup

Follow these steps to run HireHub locally.

### Prerequisites

Make sure you have installed:

- Node.js and npm
- Java JDK 21
- MySQL Server
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Jenish-69/HireHub.git
```

```bash
cd HireHub
```

### 2. Set up the frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at:

```text
http://localhost:5173
```

### 3. Set up the database

1. Start your MySQL server.
2. Create a database for HireHub.
3. Configure your database name, username and password in the Spring Boot application's configuration file.

Example:

```properties
spring.datasource.url=jdbc:mysql://localhost:3306/hirehub
spring.datasource.username=YOUR_USERNAME
spring.datasource.password=YOUR_PASSWORD

spring.jpa.hibernate.ddl-auto=update
```

### 4. Run the backend

Open another terminal:

```bash
cd hirehub
```

On Windows:

```bash
mvnw.cmd spring-boot:run
```

The backend will run at:

```text
http://localhost:8080
```

> If Maven is installed globally, you can also use `mvn spring-boot:run`.

## 🔗 REST API Endpoints

The backend provides REST APIs for job management.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Check backend health |
| GET | `/api/jobs` | Retrieve all jobs |
| GET | `/api/jobs/{id}` | Retrieve a job by ID |
| POST | `/api/jobs` | Create a job |
| PUT | `/api/jobs/{id}` | Update a job |
| DELETE | `/api/jobs/{id}` | Delete a job |
| GET | `/api/jobs/search?keyword=java` | Search jobs |

## 📁 Project Structure

```text
HireHub/
│
├── frontend/             # React + TypeScript frontend
│   ├── src/
│   ├── public/
│   └── package.json
│
├── hirehub/              # Spring Boot backend
│   ├── src/
│   │   └── main/
│   │       ├── java/
│   │       └── resources/
│   └── pom.xml
│
├── .gitignore
└── README.md
```

## 🔮 Future Enhancements

- Resume upload and management.
- Email notifications for application updates.
- Advanced job filtering.
- Recruiter and company profiles.
- Application analytics dashboard.
- Deployment to a cloud hosting platform.

## 👨‍💻 Author

**Jenish R Jebaraj**

Computer Science Engineering Student

GitHub: [@Jenish-69](https://github.com/Jenish-69)

Project Repository: [HireHub](https://github.com/Jenish-69/HireHub)

---

⭐ If you find this project interesting, consider giving the repository a star!

**Built with dedication as a full-stack development project.**