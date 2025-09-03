import pygame
screen = pygame.display.set_mode((800, 600))

def zoom_in_center(source:pygame.Surface):
    x = 0
    y = 0
    center_position = (400, 300)
    while x < 300:
        x += 0.2
        y += 0.2
        screen.fill((20, 20, 20))
        image = pygame.transform.scale(source, (x, y))
        image_rect = image.get_rect(center=center_position)
        screen.blit(image, image_rect)
        pygame.display.update()

def zoom_out_center(source:pygame.Surface):
    x = 300
    y = 300
    center_position = (400, 300)
    while x > 0:
        x -= 0.2
        y -= 0.2
        screen.fill((20, 20, 20))
        image = pygame.transform.scale(source, (x, y))
        image_rect = image.get_rect(center=center_position)
        screen.blit(image, image_rect)
        pygame.display.update()

def fade_in(source:pygame.Surface):
    alpha = 0
    while alpha < 255:
        alpha += 1
        source.set_alpha(alpha)
        screen.blit(source, (150, 80))


def fade_out(source:pygame.Surface):
    alpha = 255
    while alpha > 0:
        alpha -= 1
        source.set_alpha(alpha)
        screen.fill((20, 20, 20))
        screen.blit(source, (400, 300))
        pygame.display.update()

def slide_in(source:pygame.Surface):
    x = -source.get_width()
    y = 300
    while x < 400:
        x += 1
        screen.fill((20, 20, 20))
        screen.blit(source, (x, y))
        pygame.display.update()

def slide_out(source:pygame.Surface):
    x = 400
    y = 300
    while x > 800:
        x -= 1
        screen.fill((20, 20, 20))
        screen.blit(source, (x, y))
        pygame.display.update()

def rotate(source:pygame.Surface):
    angle = 0
    while angle < 360:
        angle += 1
        screen.fill((20, 20, 20))
        image = pygame.transform.rotate(source, angle)
        image_rect = image.get_rect(center=(400, 300))
        screen.blit(image, image_rect)
        pygame.display.update()

def shake(source:pygame.Surface):
    x = 0
    y = 0
    while x < 10:
        x += 1
        y += 1
        screen.fill((20, 20, 20))
        image = pygame.transform.rotate(source, x)
        image_rect = image.get_rect(center=(400 + x, 300 + y))
        screen.blit(image, image_rect)
        pygame.display.update()

def bounce(source:pygame.Surface):
    x = 0
    y = 0
    direction = 1
    while x < 300:
        x += direction
        y += direction
        if x >= 300 or x <= 0:
            direction *= -1
        screen.fill((20, 20, 20))
        image = pygame.transform.scale(source, (x, y))
        image_rect = image.get_rect(center=(400, 300))
        screen.blit(image, image_rect)
        pygame.display.update()

def pulse(source:pygame.Surface):
    x = 0
    y = 0
    direction = 1
    while x < 300:
        x += direction
        y += direction
        if x >= 300 or x <= 0:
            direction *= -1
        screen.fill((20, 20, 20))
        image = pygame.transform.scale(source, (x, y))
        image_rect = image.get_rect(center=(400, 300))
        screen.blit(image, image_rect)
        pygame.display.update()

def wobble(source:pygame.Surface):
    x = 0
    y = 0
    direction = 1
    while x < 300:
        x += direction
        y += direction
        if x >= 300 or x <= 0:
            direction *= -1
        screen.fill((20, 20, 20))
        image = pygame.transform.scale(source, (x, y))
        image_rect = image.get_rect(center=(400 + x, 300 + y))
        screen.blit(image, image_rect)
        pygame.display.update()

def spin(source:pygame.Surface):
    angle = 0
    while angle < 360:
        angle += 1
        screen.fill((20, 20, 20))
        image = pygame.transform.rotate(source, angle)
        image_rect = image.get_rect(center=(400, 300))
        screen.blit(image, image_rect)
        pygame.display.update()