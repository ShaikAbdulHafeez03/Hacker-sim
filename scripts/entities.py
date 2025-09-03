class PhysicalEntity:
    def __init__(self, game, entity_type, position , size):
        self.name = game
        self.entity_type = entity_type
        self.position = list(position)
        self.size = size
        self.velocity = [0, 0]
        

    def update(self, movement=(0,0)):
        self.position[0] += self.velocity[0] + movement[0]
        self.position[1] += self.velocity[1] + movement[1]

    def render(self, surface):
        return surface.blit(self.name.assets["player"], (self.position[0], self.position[1]))
        