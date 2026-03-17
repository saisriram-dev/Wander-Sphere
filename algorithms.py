import heapq
from collections import deque

# DIJKSTRA
def dijkstra(graph, start, end):
    distances = {node: float('inf') for node in graph}
    distances[start] = 0
    pq = [(0, start)]
    parent = {}

    while pq:
        current_dist, node = heapq.heappop(pq)

        for neighbor, weight in graph[node]:
            distance = current_dist + weight

            if distance < distances[neighbor]:
                distances[neighbor] = distance
                parent[neighbor] = node
                heapq.heappush(pq, (distance, neighbor))

    path = []
    current = end
    while current in parent:
        path.append(current)
        current = parent[current]

    path.append(start)
    path.reverse()

    return path, distances[end]


# BFS (Queue)
def bfs(graph, start, end):
    visited = set()
    queue = deque([(start, [start])])

    while queue:
        node, path = queue.popleft()

        if node == end:
            return path, len(path)

        if node not in visited:
            visited.add(node)
            for neighbor, _ in graph[node]:
                queue.append((neighbor, path + [neighbor]))

    return [], 0


# DFS (Stack)
def dfs(graph, start, end):
    visited = set()
    stack = [(start, [start])]

    while stack:
        node, path = stack.pop()

        if node == end:
            return path, len(path)

        if node not in visited:
            visited.add(node)
            for neighbor, _ in graph[node]:
                stack.append((neighbor, path + [neighbor]))

    return [], 0
