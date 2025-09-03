import sys
import pygame
from scripts.animations import fade_in, zoom_in_center
from scripts.components.textbox import TextBox
from scripts.entities import PhysicalEntity
from scripts.utils import load_image
skull = pygame.image.load("assets\images\entities\skull.png")
hacker = pygame.image.load("assets\images\entities\hack.png")

pygame.init()

pygame.display.set_caption( "Hacker Sim",icontitle="Hacker")
pygame.display.set_icon(hacker)

class Game:
    def __init__(self):
        self.screen = pygame.display.set_mode((800, 600))
        self.clock = pygame.time.Clock()
        pygame.display.set_caption("Hacker Sim", icontitle="Hacker")
        pygame.display.set_icon(hacker)
        self.title = TextBox(
            screen=self.screen,
            width=300,
            height=150,
            header_text="Journey to Hack the AI",
            para_text="",
            align="top-center",  # change to "top-left", "center-right", etc.
            header_font_size=36,
            para_font_size=22,
            bg_color=(0, 180, 0),
            border_color=(200, 200, 255),
            text_color=(0, 255, 0),
            text_align="center"
        )
        self.entry = TextBox(
            screen=self.screen,
            width=300,
            height=150,
            header_text="Welcome!",
            para_text="To HACKER SIM",
            align="bottom-center",  # change to "top-left", "center-right", etc.
            header_font_size=36,
            para_font_size=22,
            bg_color=(0, 180, 0),
            border_color=(200, 200, 255),
            text_color=(0, 255, 0),
            text_align="center"
        )
        self.assets = {
            "player": load_image("hack.png"),
        }
        # self.player = PhysicalEntity(self,"player",position=(150, 80),size=(50, 50))
        self.clock = pygame.time.Clock()
    def run(self):
        
        zoom_in_center(skull)
        start_ticks = pygame.time.get_ticks()  
        duration = 5000
        while True:
            elapsed = pygame.time.get_ticks() - start_ticks
            self.screen.fill((20, 20, 20))
            if elapsed < duration:   
                self.title.draw(self.screen)
                fade_in(hacker)
                self.entry.draw(self.screen)
            # self.player.update((0, 0))
            # self.player.render(self.screen)

            for event in pygame.event.get():
                if event.type == pygame.QUIT:
                    pygame.quit()
                    sys.exit()
            pygame.display.update()
            self.clock.tick(60)

Game().run()


