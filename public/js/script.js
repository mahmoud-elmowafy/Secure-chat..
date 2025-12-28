console.log("✅ script.js loaded");

// =====================================
// 🟢 REGISTER
// =====================================
const registerForm = document.getElementById("registerForm");
if (registerForm) {
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const username = document.getElementById("newUsername").value.trim();
    const password = document.getElementById("newPassword").value.trim();

    if (!username || !password) {
      return alert("⚠️ Please fill all fields");
    }

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Register failed");

      // ✅ SAVE EVERYTHING CONSISTENTLY
      localStorage.setItem(
        "currentUser",
        JSON.stringify({
          username: data.user.username,
          token: data.token,
        })
      );
      localStorage.setItem("token", data.token);

      alert("✅ Registered successfully");
      window.location.href = "dashboard.html";
    } catch (err) {
      alert("❌ " + err.message);
    }
  });
}

// =====================================
// 🔵 LOGIN
// =====================================
const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();

    if (!username || !password) {
      return alert("⚠️ Enter username and password");
    }

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Login failed");

      // ✅ SAVE EVERYTHING CONSISTENTLY
      localStorage.setItem(
        "currentUser",
        JSON.stringify({
          username: data.user.username,
          token: data.token,
        })
      );
      localStorage.setItem("token", data.token);

      window.location.href = "dashboard.html";
    } catch (err) {
      alert("❌ " + err.message);
    }
  });
}
