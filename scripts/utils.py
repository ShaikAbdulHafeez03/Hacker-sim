import pygame

BASE_IMAGE_PATH = "assets/images/entities/"
BASE_SOUND_PATH = "assets/sounds/"

def load_image(image_name: str) -> pygame.Surface:
    return pygame.image.load(BASE_IMAGE_PATH + image_name).convert_alpha()