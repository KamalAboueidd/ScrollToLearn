# Content Delivery Network (CDN)

## Overview
A Content Delivery Network (CDN) is a distributed system of servers deployed across multiple geographical locations worldwide. Its primary purpose is to accelerate web page loading times and reduce buffering for users by serving content from the server closest to their physical location.

## How It Works: Origin vs. Edge Servers
1. **Origin Server:** This is the primary, central server where you initially deploy and host your website's source code and files.
2. **Edge Servers:** These are distributed proxy servers located across various regions and continents. They act as intelligent caches for the Origin Server.
3. **Caching Mechanism:** When a user requests content from a region, the nearest Edge Server checks its cache. If the data is not present, it fetches it once from the Origin Server, caches it locally, and serves it instantly to subsequent users in that region.
<img width="800" height="400" alt="_content_delivery_network" src="https://github.com/user-attachments/assets/7f5db79a-2a44-411c-90d8-33b85152446b" />
<img width="1559" height="386" alt="image" src="https://github.com/user-attachments/assets/ee589e02-c804-484d-8c85-a3fdee006e59" />

