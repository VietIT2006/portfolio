window.addEventListener("DOMContentLoaded", () => {
    const skillElement = document.getElementById("skill");
    const messages = [
        "Full Stack Software Engineer",
        "Software Engineering Student @ PTIT HCMC",
        "Building Microservices, Mobile & SaaS Apps"
    ];
    let index = 0;

    function typeMessage(text, callback) {
        let charIndex = 0;
        skillElement.textContent = "";

        const typing = setInterval(() => {
            skillElement.textContent += text[charIndex];
            charIndex++;

            if (charIndex === text.length) {
                clearInterval(typing);
                setTimeout(callback, 2000); // Wait 2s before switching text
            }
        }, 80); // Typing speed per character
    }

    function cycleMessages() {
        typeMessage(messages[index], () => {
            index = (index + 1) % messages.length;
            cycleMessages();
        });
    }

    cycleMessages();
});
