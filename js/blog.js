export default function initBlog(content) {
    const list = content.querySelector(".page-list");

    fetch(new URL("../data/page.json", import.meta.url), { cache: "no-store" })
      .then((response) => {
        if (!response.ok) {
          throw new Error("HTTP error: " + response.status);
        }
        return response.json();
      })
      .then((data) => {
        const blogPosts = data.pages.map((post) => ({
          title: post.title,
          date: post["date-time"],
          content: post.content,
          img: new URL(post.img, new URL("../container/blog/", import.meta.url)).href,
        }));

        blogPosts.forEach((post) => {
          const page = document.createElement("div");
          page.className = "page surface";

          page.innerHTML = `
            <div class="flex">
              <div class="date">
                <div class="line"></div>
                ${post.date}
              </div>
              <div class="title">${post.title}</div>
              <div class="content">
                <p>${post.content}</p>
              </div>
            </div>
            <div class="preview"><img src="${post.img}" alt=""></div>
          `;

          list.appendChild(page);
        });
      })
      .catch((err) => console.error("Failed to load JSON:", err));
}
