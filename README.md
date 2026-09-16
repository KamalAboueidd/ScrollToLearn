# Content Delivery Network (CDN)

## Overview
A Content Delivery Network (CDN) is a distributed system of servers deployed across multiple geographical locations worldwide. Its primary purpose is to accelerate web page loading times and reduce buffering for users by serving content from the server closest to their physical location.

## How It Works: Origin vs. Edge Servers
1. **Origin Server:** This is the primary, central server where you initially deploy and host your website's source code and files.
2. **Edge Servers:** These are distributed proxy servers located across various regions and continents. They act as intelligent caches for the Origin Server.
3. **Caching Mechanism:** When a user requests content from a region, the nearest Edge Server checks its cache. If the data is not present, it fetches it once from the Origin Server, caches it locally, and serves it instantly to subsequent users in that region.
<img width="800" height="400" alt="_content_delivery_network" src="https://github.com/user-attachments/assets/7f5db79a-2a44-411c-90d8-33b85152446b" />
<img width="1559" height="386" alt="image" src="https://github.com/user-attachments/assets/ee589e02-c804-484d-8c85-a3fdee006e59" />


## Critical Rendering Path (CRP)
<img width="597" height="335" alt="1_aGubP3Vc8daDvDP3HuGxoA" src="https://github.com/user-attachments/assets/a042fff7-183d-43ff-84e7-a82cf242e6f2" />

### 1. What is CRP? 
The **Critical Rendering Path (CRP)** is the sequence of steps the browser goes through to convert HTML, CSS, and JavaScript into actual pixels rendered on the screen. Optimizing the CRP is crucial for achieving high-performance web pages and avoiding rendering delays (like blank white screens).

### 2. Step-by-Step Rendering Journey
1. **Bytes to Characters:** 
   * The browser receives raw bytes of HTML, CSS, or JS from the server and translates them into individual characters based on file encoding (e.g., UTF-8).

2. **Building the DOM (Document Object Model):** 
   * The browser parses the HTML markup and builds a tree structure of nodes and objects, representing the structure and content of the document.

3. **Building the CSSOM (CSS Object Model):** 
   * Simultaneously, the browser parses CSS files and builds the CSSOM tree, which dictates how the DOM elements should be styled, colored, and positioned.

4. **Creating the Render Tree:** 
   * The browser combines the **DOM** and **CSSOM** trees into a single **Render Tree**. 
   * *Note:* Hidden elements (such as those with `display: none`) are excluded from this tree because they do not affect the visual layout.
  
5. **Layout (Reflow):** 
   * The browser calculates the exact geometric coordinates and sizes (width, height, and position) of every visible element on the page.

6. **Paint (Rasterization):** 
   * The final step where the browser draws/paints the actual pixels onto the screen based on the layout calculations and styling instructions.

## Flash Of Unstyled Content (FOUC) .
- a technical glitch where a web browser briefly displays a web page's HTML content using the browser's default styles before the external CSS stylesheet has fully loaded and applied
<img width="1200" height="502" alt="1_FkDOc-95tVoOMibLpcT5AA" src="https://github.com/user-attachments/assets/d8152097-a138-4261-8f68-c3b6f885df4b" />
